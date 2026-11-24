// SPDX-License-Identifier: GPL-3.0-or-later
const { randomBytes, randomUUID, timingSafeEqual } = require('node:crypto');
const mongoose = require('mongoose');
const Account = require('../../models/account.model');
const Ticket = require('../../models/ticket.model');
const { validId, validDecision, decisions, free, openTicket, initialStatus, sourceIdPattern } =
  require('../../integrations/sirocco/ticket-workflow');

const enabled = req => Boolean(req.app.locals.siroccoTicketDefinition);
const active = { status: 'active', deleted: false };
const matchesSecret = (left, right) => typeof left === 'string' && typeof right === 'string' &&
  /^[a-f0-9]{64}$/.test(left) && /^[a-f0-9]{64}$/.test(right) &&
  timingSafeEqual(Buffer.from(left, 'hex'), Buffer.from(right, 'hex'));
const detailPath = req => req.baseUrl + '/' + req.params.id;

exports.locals = async (req, ticket) => {
  if (!enabled(req) || ticket.deleted) return {};
  const actor = String(req.session.adminUser._id);
  req.session.ticketInvestigationCsrf ??= randomBytes(32).toString('hex');
  const intent = ticket.investigation;
  let assigneeName, assignees;
  if (intent) {
    const account = await Account.findById(intent.assignee).select('fullName').lean();
    assigneeName = account?.fullName;
  } else if (['pending', 'in-progress'].includes(ticket.status)) {
    assignees = await Account.find({ ...active, _id: { $ne: actor } }).sort({ fullName: 1 }).select('fullName').lean();
  }
  return { investigationEnabled: true, investigationCsrf: req.session.ticketInvestigationCsrf,
    investigationActor: actor, investigationAssignees: assignees, investigationAssigneeName: assigneeName,
    investigationDecisions: decisions };
};

exports.authorize = async (req, res, next) => {
  if (!enabled(req) || !validId(req.params.id)) return res.status(404).send('Không tìm thấy phản ánh.');
  const actor = String(req.session.adminUser._id);
  if (!validId(actor) || !matchesSecret(req.session.ticketInvestigationCsrf, req.body?.csrf) ||
      !await Account.exists({ _id: actor, ...active })) {
    return res.status(403).send('Phiên thao tác không hợp lệ. Hãy mở lại phản ánh từ EcoTrack.');
  }
  res.locals.investigationActor = actor;
  next();
};

async function sourceLink(id) {
  if (typeof id !== 'string' || !sourceIdPattern.test(id)) return null;
  const item = await mongoose.connection.db.collection('sirocco_outbox').findOne({
    _id: id, status: { $in: ['active', 'verified', 'rejected'] },
  }, { projection: { snapshotHash: 1 } });
  if (!item || !sourceIdPattern.test(item.snapshotHash || '')) return null;
  return { caseId: id, sha256: item.snapshotHash };
}

exports.assign = async (req, res) => {
  const { assignee, sourceCaseId = '' } = req.body;
  const id = req.params.id;
  const actor = res.locals.investigationActor;
  if (!validId(assignee) || assignee === actor || typeof sourceCaseId !== 'string') {
    return res.status(422).send('Chọn một người điều tra khác người giao.');
  }
  const ticket = await Ticket.findOne({ _id: id, ...openTicket }).select('investigation').lean();
  if (!ticket) return res.status(404).send('Không tìm thấy phản ánh.');
  if (!ticket.investigation) {
    if (!await Account.exists({ _id: assignee, ...active })) {
      return res.status(422).send('Người điều tra phải có tài khoản quản trị đang hoạt động.');
    }
    const source = sourceCaseId ? await sourceLink(sourceCaseId) : undefined;
    if (sourceCaseId && !source) return res.status(422).send('Mã hồ sơ nguồn chưa có bản chụp để đối chiếu.');
    const added = await Ticket.updateOne({ _id: id, ...openTicket, ...free, status: initialStatus }, {
      $set: { status: 'in-progress', investigation: { state: 'queued', definitionId: req.app.locals.siroccoTicketDefinition,
        reference: randomUUID(), assigneeRef: randomUUID(), requestedBy: actor, assignee, source,
        requestedAt: new Date(), attempts: 0, nextAttemptAt: new Date() } },
    });
    if (added.matchedCount) return res.redirect(303, detailPath(req));
  }
  const saved = await Ticket.findOne({ _id: id, ...openTicket }).select('investigation').lean();
  const intent = saved?.investigation;
  if (intent?.requestedBy === actor && intent.assignee === assignee && (intent.source?.caseId || '') === sourceCaseId) {
    return res.redirect(303, detailPath(req));
  }
  return res.status(409).send('Phản ánh đã thay đổi. Hãy tải lại trước khi giao điều tra.');
};

exports.resolve = async (req, res) => {
  const id = req.params.id;
  const actor = res.locals.investigationActor;
  const { decision } = req.body;
  if (!validDecision(decision)) return res.status(422).send('Chọn một kết luận hợp lệ.');
  const owner = { _id: id, ...openTicket, 'investigation.assignee': actor };
  const saved = await Ticket.updateOne({ ...owner, 'investigation.state': 'assigned' }, {
    $set: { 'investigation.state': 'submitted', 'investigation.decision': decision,
      'investigation.submittedAt': new Date(), 'investigation.nextAttemptAt': new Date(),
      'investigation.attempts': 0 },
  });
  if (saved.matchedCount) return res.redirect(303, detailPath(req));
  const ticket = await Ticket.findOne({ _id: id, ...openTicket }).select('investigation').lean();
  if (!ticket) return res.status(404).send('Không tìm thấy phản ánh.');
  if (ticket.investigation?.assignee !== actor) return res.status(403).send('Chỉ người được giao có thể gửi kết luận.');
  if (['submitted', 'completed'].includes(ticket.investigation.state) && ticket.investigation.decision === decision) {
    return res.redirect(303, detailPath(req));
  }
  return res.status(409).send('Kết luận đã được gửi hoặc quy trình chưa sẵn sàng. Hãy tải lại phản ánh.');
};

exports.retry = async (req, res) => {
  const actor = res.locals.investigationActor;
  const saved = await Ticket.updateOne({ _id: req.params.id, ...openTicket,
    'investigation.state': { $in: ['queued', 'submitted'] }, 'investigation.nextAttemptAt': null,
    $or: [{ 'investigation.requestedBy': actor }, { 'investigation.assignee': actor }],
  }, { $set: { 'investigation.nextAttemptAt': new Date() } });
  if (!saved.matchedCount) return res.status(409).send('Yêu cầu chưa cần thử lại hoặc bạn không phụ trách phản ánh này.');
  return res.redirect(303, detailPath(req));
};
