'use strict';

// Runs the file server without Electron, for curl/phone testing:
//   node scripts/serve-dev.js <folder> [port]
const path = require('path');
const { createFileServer } = require('../src/main/server/server');
const { DEFAULT_PORT } = require('../src/shared/constants');

const [folder, portArg] = process.argv.slice(2);
if (!folder) {
  console.error('Usage: node scripts/serve-dev.js <folder> [port]');
  process.exit(1);
}

const share = {
  id: 'dev000',
  name: path.basename(path.resolve(folder)) || 'Root',
  path: path.resolve(folder),
};
const server = createFileServer({
  getShares: () => [share],
  getPort: () => Number(portArg) || DEFAULT_PORT,
  getAllowUpload: () => true,
});

server.start().then(({ port }) => {
  console.log(`Serving ${share.path} on http://0.0.0.0:${port}/  (Ctrl+C to stop)`);
});
process.on('SIGINT', () => server.stop().then(() => process.exit(0)));
