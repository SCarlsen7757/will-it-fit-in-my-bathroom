const fs = require('node:fs');
const path = require('node:path');
const config = require('../src/room.config');
const apiFiles = require('./api');

const output = path.resolve(__dirname, '../dist');
fs.cpSync(path.resolve(__dirname, '../src'), output, { recursive: true });

let count = 0;
let bytes = 0;
let lastDir;
for (const [file, result] of apiFiles(config)) {
  const target = path.join(output, 'api', file);
  const dir = path.dirname(target);
  if (dir !== lastDir) fs.mkdirSync(dir, { recursive: true });
  lastDir = dir;
  const json = JSON.stringify(result);
  fs.writeFileSync(target, json);
  bytes += Buffer.byteLength(json);
  count++;
}
console.log(`Generated ${count} JSON files (${bytes} bytes) in dist/api`);
