#!/usr/bin/env node
/**
 * Fail if TREE.md does not match a fresh generator run, ignoring the Generated timestamp.
 */
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const treePath = resolve(root, 'TREE.md');

function normalize(text) {
  return text
    .replace(/^Generated: .*$/m, 'Generated: TIMESTAMP')
    .replace(/^Commit: .*$/m, 'Commit: SHA');
}

const before = readFileSync(treePath, 'utf8');
execSync('node scripts/generate-tree.mjs', { cwd: root, stdio: 'inherit' });
const after = readFileSync(treePath, 'utf8');
if (normalize(before) !== normalize(after)) {
  writeFileSync(treePath, before);
  console.error('TREE.md is stale. Run node scripts/generate-tree.mjs and commit TREE.md.');
  process.exit(1);
}
writeFileSync(treePath, before);
console.log('TREE.md matches the working tree');
