# RUNBOOK.md

Offline build and test for CDI Calculator V5.

## Toolchain

- Rust 1.101.0 from `rust-toolchain.toml`
- Node 22
- wasm-bindgen-cli 0.2.100

## Commands

```bash
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo test -p cdi-core --test golden_lock
npm test
node scripts/generate-tree.mjs
node scripts/check-tree.mjs
```

`npx tsc --noEmit` starts after TypeScript lands.

## Operate

1. Pages: `npm run build` with `VITE_BASE_PATH=/Circadian-Duration-Index-CDI-Calculator/`
2. Windows `.exe`: `npx tauri build --bundles nsis`
3. CLI: `cargo run -p cdi-cli -- --sample --json`

No network is required after dependencies are fetched. Recordings stay on the operator machine.
