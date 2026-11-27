// SPDX-License-Identifier: GPL-3.0-or-later
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { hash } = require('./source');
const { ticketClient } = require('./ticket-workflow');
const manifest = require('./ticket-manifest.json');

async function main() {
  const xml = await readFile(join(__dirname, manifest.workflow), 'utf8');
  const digest = hash(xml);
  const result = await ticketClient(process.env, true).request('/deployments', {
    name: 'ticket-investigation-' + digest.slice(0, 24), xml,
  }, { 'X-Core-Operation-Id': digest + '_deploy' });
  console.log(JSON.stringify({ definitionId: result.id, workflowSha256: digest, clientId: manifest.id }));
}

main().catch(error => {
  console.error(error.code || 'TICKET_INSTALL_FAILED');
  process.exitCode = 1;
});
