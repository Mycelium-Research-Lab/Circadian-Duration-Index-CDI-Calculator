#!/usr/bin/env node
/**
 * Purpose:         Fail if a convention source file is missing the four-line header.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Purpose, Requirement IDs, Invariants, and Failure Modes appear in the first 20 lines.
 * Failure Modes:   Missing header text exits 1. Domain-type files also require Bounded Context.
 */
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const roots = ['src', 'crates', 'src-tauri', 'tests', 'fuzz/fuzz_targets'];
const exts = new Set(['.rs', '.ts', '.tsx', '.js', '.mjs', '.d.ts', '.py']);
const skipDir = new Set(['target', 'node_modules', 'icons', 'gen', 'capabilities']);
const required = ['Purpose:', 'Requirement IDs:', 'Invariants:', 'Failure Modes:'];

function walk(dir, out) {
  if (!statSync(dir, { throwIfNoEntry: false })) return;
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name);
    const rel = relative(root, abs).replaceAll('\\', '/');
    const st = statSync(abs);
    if (st.isDirectory()) {
      if (skipDir.has(name)) continue;
      walk(abs, out);
      continue;
    }
    if (!st.isFile()) continue;
    try {
      execSync(`git check-ignore -q -- ${JSON.stringify(rel)}`, { cwd: root, stdio: 'ignore' });
      continue;
    } catch {
      // tracked or unignored source file
    }
    const dot = name.lastIndexOf('.');
    const ext = name.endsWith('.d.ts') ? '.d.ts' : dot >= 0 ? name.slice(dot) : '';
    if (!exts.has(ext)) continue;
    out.push(rel);
  }
}

function isDomainType(rel) {
  return (
    rel.includes('/domain/') ||
    rel.endsWith('/engine/types.ts') ||
    rel.endsWith('/ml/features.rs') ||
    rel.endsWith('/ml/feature_schema.rs') ||
    rel.endsWith('/baseline/mod.rs') ||
    rel.endsWith('/intake/workbook.rs')
  );
}

const files = [];
for (const dir of roots) walk(resolve(root, dir), files);
files.sort();

let failed = 0;
for (const rel of files) {
  const text = readFileSync(resolve(root, rel), 'utf8');
  const head = text.split(/\r?\n/).slice(0, 20).join('\n');
  const missing = required.filter((key) => !head.includes(key));
  if (isDomainType(rel) && !head.includes('Bounded Context:')) missing.push('Bounded Context:');
  if (missing.length) {
    console.error(`${rel}: missing ${missing.join(', ')}`);
    failed += 1;
  }
}

if (failed) {
  console.error(`check-headers: ${failed} file(s) missing convention headers`);
  process.exit(1);
}
console.log(`check-headers: ${files.length} files have convention headers`);
