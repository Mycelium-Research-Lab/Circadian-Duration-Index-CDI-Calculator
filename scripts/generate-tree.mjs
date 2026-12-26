#!/usr/bin/env node
/**
 * Generate TREE.md from the working tree. Honor .gitignore. Do not hand-edit TREE.md.
 */
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const skipDir = new Set([
  '.git',
  'node_modules',
  'target',
  'dist',
  'dist-windows',
  '.superpowers',
  'coverage',
  '.mypy_cache',
  '.ruff_cache',
  '.venv',
]);

function gitIgnored(rel) {
  try {
    execSync(`git check-ignore -q -- ${JSON.stringify(rel)}`, { cwd: root, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function isBinary(buf) {
  const n = Math.min(buf.length, 8000);
  for (let i = 0; i < n; i += 1) {
    if (buf[i] === 0) return true;
  }
  return false;
}

function lineCount(buf) {
  if (buf.length === 0) return 0;
  let lines = 0;
  for (let i = 0; i < buf.length; i += 1) {
    if (buf[i] === 10) lines += 1;
  }
  if (buf[buf.length - 1] !== 10) lines += 1;
  return lines;
}

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name);
    const rel = relative(root, abs).replaceAll('\\', '/');
    if (rel === 'docs/superpowers' || rel.startsWith('docs/superpowers/')) continue;
    const st = statSync(abs);
    if (st.isDirectory()) {
      if (skipDir.has(name)) continue;
      if (gitIgnored(rel)) continue;
      walk(abs, out);
      continue;
    }
    if (!st.isFile()) continue;
    if (rel === 'TREE.md') continue;
    if (gitIgnored(rel)) continue;
    const buf = readFileSync(abs);
    const binary = isBinary(buf);
    const lines = binary ? 0 : lineCount(buf);
    const source = /^(src|tests|proofs|crates|src-tauri)\//.test(rel) && /\.(rs|ts|tsx|js|jsx|mjs)$/.test(rel);
    const oversize = source && lines > 500;
    out.push({ rel, bytes: st.size, lines: binary ? 'binary' : String(lines), oversize });
  }
}

function commitSha() {
  try {
    return execSync('git rev-parse --short HEAD', { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

const files = [];
walk(root, files);
files.sort((a, b) => a.rel.localeCompare(b.rel));

const now = new Date().toISOString();
const lines = [
  '# TREE.md',
  `Generated: ${now}`,
  `Commit: ${commitSha()}`,
  'Refactor trigger: source files > 500 lines flagged OVERSIZE',
  '',
  'Top-level roles:',
  '- crates/        Rust engine, CLI, and WASM adapter',
  '- src/           React UI',
  '- src-tauri/     Windows Tauri adapter',
  '- tests/         golden fixtures plus unit, integration, and edge suites',
  '- proofs/        Tier 1 note; Kani and Verus out of scope',
  '- docs/          architecture, threat model, security, glossary',
  '- scripts/       TREE.md generator and WASM build',
  '- demos/         feature and usage motion artifacts',
  '- sbom/          CycloneDX / SPDX SBOM output',
  '- ml/            Python training scaffold, not the scoring engine',
  '- fuzz/          cargo-fuzz parser targets; excluded from the product workspace',
  '',
  'TREE.md itself is omitted from the file table so the generator is stable.',
  '',
  '| Path | Bytes | Lines | Flag |',
  '| --- | ---: | ---: | --- |',
];

for (const file of files) {
  const flag = file.oversize ? 'OVERSIZE' : '';
  lines.push(`| ${file.rel} | ${file.bytes} | ${file.lines} | ${flag} |`);
}

writeFileSync(join(root, 'TREE.md'), `${lines.join('\n')}\n`);
console.log(`wrote TREE.md with ${files.length} files`);
