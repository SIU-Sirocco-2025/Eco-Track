// SPDX-License-Identifier: GPL-3.0-or-later
const { randomUUID } = require('node:crypto');
const Ticket = require('../../models/ticket.model');
const { Connector, ConnectorError } = require('./client');
const manifest = require('./ticket-manifest.json');

const ticketIdPattern = /^[a-f0-9]{24}$/;
const sourceIdPattern = /^[a-f0-9]{64}$/;
const decisions = Object.freeze({ discrepancy: 'Có sai lệch cần xử lý', explained: 'Đã giải thích số đo' });
const due = ['queued', 'submitted'];
const openTicket = { deleted: { $ne: true } };
const initialStatus = { $in: ['pending', 'in-progress'] };
const free = { investigation: { $exists: false } };
const terminal = { 'investigation.state': 'completed' };
const taskKey = 'investigate';
const operationId = (reference, step) => `ticket_${reference}_${step}`;
const businessKey = reference => `eco-ticket-${reference}`;
const validId = value => typeof value === 'string' && ticketIdPattern.test(value);
const validDecision = value => typeof value === 'string' && Object.hasOwn(decisions, value);

function ticketClient(env, deploy = false) {
  return new Connector({
    url: env.CORE_API_URL, token: env.SIROCCO_TICKET_CONNECTOR_TOKEN,
    clientId: manifest.id, deploy, objects: false, timeout: deploy ? 45000 : 6000,
  });
}

function workflowError(code) {
  return new ConnectorError(code, 502, true);
}

function assertJournal(journal, operation, action, expected) {
  if (journal.operationId !== operation || journal.action !== action || journal.state !== 'applied' ||
      Object.entries(expected).some(([field, value]) => journal.resource?.[field] !== value)) {
    throw workflowError('TICKET_JOURNAL_UNCONFIRMED');
  }
}

function oneTask(result, processId, assignee) {
  const tasks = result.data;
  if (tasks?.length !== 1 || tasks[0].taskDefinitionKey !== taskKey ||
      tasks[0].assignee !== assignee || typeof tasks[0].id !== 'string' || !tasks[0].id ||
      (tasks[0].processInstanceId && tasks[0].processInstanceId !== processId)) {
    throw workflowError('TICKET_TASK_UNCONFIRMED');
  }
  return tasks[0].id;
}

async function start(client, intent) {
  const key = businessKey(intent.reference);
  const operation = operationId(intent.reference, 'start');
  const { id: processId } = await client.workflow({
    operation: 'processes.start', definitionId: intent.definitionId, businessKey: key,
    variables: { ticketRef: intent.reference, investigator: intent.assigneeRef },
  }, operation);
  if (typeof processId !== 'string' || !processId) throw workflowError('TICKET_PROCESS_UNCONFIRMED');
  const [journal, result] = await Promise.all([
    client.request('/operations/' + operation),
    client.workflow({ operation: 'tasks.list', processId }),
  ]);
  assertJournal(journal, operation, 'processes.start', { processId, businessKey: key, definitionId: intent.definitionId });
  return { 'investigation.state': 'assigned', 'investigation.processId': processId,
    'investigation.taskId': oneTask(result, processId, intent.assigneeRef) };
}

async function complete(client, intent) {
  const { processId, taskId, decision } = intent;
  const operation = operationId(intent.reference, 'complete');
  await client.workflow({ operation: 'tasks.complete', taskId, variables: { ticketOutcome: decision } }, operation);
  const [journal, ended, finished] = await Promise.all([
    client.request('/operations/' + operation),
    client.workflow({ operation: 'tasks.ended', processId, taskId }),
    client.workflow({ operation: 'processes.finished', processId }),
  ]);
  assertJournal(journal, operation, 'tasks.complete', { processId, taskId, definitionId: intent.definitionId });
  if (!ended.data?.some(task => task.id === taskId && task.endTime && !task.deleteReason) ||
      !finished.data?.some(process => process.id === processId)) {
    throw workflowError('TICKET_COMPLETION_UNCONFIRMED');
  }
  return { 'investigation.state': 'completed', 'investigation.confirmedAt': new Date(), status: 'resolved' };
}

function available(now) {
  return { ...openTicket, 'investigation.state': { $in: due }, 'investigation.nextAttemptAt': { $lte: now },
    $or: [{ 'investigation.leaseUntil': { $exists: false } }, { 'investigation.leaseUntil': { $lte: now } }] };
}

async function dispatch(client, id) {
  const now = new Date();
  const lease = randomUUID();
  const ticket = await Ticket.findOneAndUpdate({ _id: id, ...available(now) }, {
    $set: { 'investigation.lease': lease, 'investigation.leaseUntil': new Date(now.getTime() + 30000) },
    $inc: { 'investigation.attempts': 1 },
  }, { new: true }).lean();
  if (!ticket) return;
  const intent = ticket.investigation;
  let fields;
  try {
    fields = intent.state === 'queued' ? await start(client, intent) : await complete(client, intent);
    fields['investigation.lastError'] = null;
    fields['investigation.nextAttemptAt'] = null;
  } catch (error) {
    fields = {
      'investigation.lastError': error instanceof ConnectorError ? error.code : 'TICKET_WORKFLOW_UNAVAILABLE',
      'investigation.nextAttemptAt': error instanceof ConnectorError && !error.retryable ? null :
        new Date(Date.now() + Math.min(300000, 2000 * 2 ** Math.min(intent.attempts, 8))),
    };
  }
  await Ticket.updateOne({ _id: id, ...openTicket, 'investigation.state': intent.state, 'investigation.lease': lease }, {
    $set: fields, $unset: { 'investigation.lease': '', 'investigation.leaseUntil': '' },
  });
}

function runTicketWorker(env) {
  const client = ticketClient(env);
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const tickets = await Ticket.find(available(new Date())).sort({ 'investigation.nextAttemptAt': 1, _id: 1 })
        .limit(5).select('_id').lean();
      await Promise.allSettled(tickets.map(ticket => dispatch(client, String(ticket._id))))
        .then(results => {
          if (results.some(result => result.status === 'rejected')) console.error('EcoTrack ticket: TICKET_DISPATCH_ERROR');
        });
    } catch {
      console.error('EcoTrack ticket: TICKET_QUEUE_UNAVAILABLE');
    } finally {
      running = false;
    }
  }, 1000);
  timer.unref();
}

module.exports = { decisions, free, terminal, openTicket, initialStatus, validId, validDecision, sourceIdPattern, ticketClient,
  runTicketWorker };
