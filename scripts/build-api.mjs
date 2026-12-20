import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { roomConfig } from '../src/room.config.ts';
import { apiFiles } from './api.mjs';

const output = resolve(import.meta.dirname, '../build/api');
const directories = new Set();
let count = 0;
for (const [file, result] of apiFiles(roomConfig)) {
  const target = resolve(output, file);
  const dir = dirname(target);
  if (!directories.has(dir)) {
    mkdirSync(dir, { recursive: true });
    directories.add(dir);
  }
  writeFileSync(target, JSON.stringify(result));
  count++;
}
console.log(`Generated ${count} JSON files in build/api`);
