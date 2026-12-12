import { cpSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { contractDir } from './contract-schema.mjs';

if (process.argv.length !== 3 || !process.argv[2]) {
  console.error('Usage: node scripts/contract-import.mjs <dest>');
  process.exitCode = 1;
} else {
  const dest = resolve(process.argv[2]);
  mkdirSync(dest, { recursive: true });
  for (const entry of ['types', 'schema', 'VERSION']) {
    cpSync(new URL(entry, contractDir), resolve(dest, entry), { recursive: true });
  }
  console.log(`Imported contract into ${dest}`);
}
