#!/usr/bin/env node
/**
 * Compile crates/cdi-wasm to a browser-loadable ES module in src/wasm/.
 */
import { execSync, spawnSync } from 'node:child_process';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'src/wasm');
mkdirSync(outDir, { recursive: true });

function run(cmd, args) {
  console.log(`$ ${cmd} ${args.join(' ')}`);
  const result = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', env: process.env });
  if (result.status !== 0) {
    throw new Error(`${cmd} exited ${result.status}`);
  }
}

try {
  run('rustup', ['target', 'add', 'wasm32-unknown-unknown']);
} catch {
  console.warn('rustup target add skipped (already installed or unavailable).');
}

run('cargo', ['build', '-p', 'cdi-wasm', '--target', 'wasm32-unknown-unknown', '--release']);

const wasmPath = resolve(root, 'target/wasm32-unknown-unknown/release/cdi_wasm.wasm');
if (!existsSync(wasmPath)) {
  throw new Error(`wasm artifact missing: ${wasmPath}`);
}

const bindgen = spawnSync('wasm-bindgen', ['--version'], { encoding: 'utf8' });
if (bindgen.status !== 0) {
  console.log('Installing wasm-bindgen-cli…');
  execSync('cargo install wasm-bindgen-cli --locked --version 0.2.100', {
    cwd: root,
    stdio: 'inherit',
  });
}

run('wasm-bindgen', [wasmPath, '--target', 'web', '--out-dir', outDir, '--out-name', 'cdi_wasm']);

const dtsPath = resolve(outDir, 'cdi_wasm.d.ts');
if (existsSync(dtsPath)) {
  const text = readFileSync(dtsPath, 'utf8');
  if (!text.split('\n').slice(0, 20).some((line) => line.includes('Purpose:'))) {
    writeFileSync(
      dtsPath,
      `/**
 * Purpose:         Declare the wasm-bindgen exports used by the browser engine.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Export names stay aligned with cdi-wasm.
 * Failure Modes:   A missing declaration fails typecheck. Runtime stays offline.
 */
${text}`,
    );
  }
}

console.log(`WASM bindings written to ${outDir}`);
