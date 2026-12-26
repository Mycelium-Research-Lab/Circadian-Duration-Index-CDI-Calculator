# RUNBOOK.md

Offline build and test for CDI Calculator V5.

## Toolchain

- Rust 1.101.0 from `rust-toolchain.toml`
- Node 22
- wasm-bindgen-cli 0.2.100

## Commands

```bash
cargo fmt --all -- --check
cargo clippy -p cdi-core -p cdi-cli -p cdi-wasm -p cdi-tests --all-targets -- -D warnings
cargo test -p cdi-core -p cdi-cli -p cdi-wasm -p cdi-tests
cargo test -p cdi-tests --test golden_lock
cargo audit
cargo deny check
npm test
npm run typecheck
node scripts/generate-tree.mjs
node scripts/check-tree.mjs
```

Windows `.exe` builds also run `cargo test --workspace` and `cargo clippy --workspace --all-targets -- -D warnings` on `windows-latest`.

`cargo-fuzz` needs nightly and is not on this stable pin. Untrusted parser coverage is `cargo test -p cdi-tests --test parsers`.

## Vendor and air-gap

```bash
cargo vendor vendor
CARGO_HOME=$PWD/.cargo-home cargo build --offline --locked -p cdi-core -p cdi-cli
```

Commit `Cargo.lock` and `package-lock.json`. After vendor, scoring needs no network.

## SBOM

```bash
cargo cyclonedx --format json --all --override-filename cdi-calculator
```

Write the CycloneDX file to `sbom/`.

## Operate

1. Pages: `npm run build` with `VITE_BASE_PATH=/Circadian-Duration-Index-CDI-Calculator/`
2. Windows `.exe`: `npx tauri build --bundles nsis`
3. CLI: `cargo run -p cdi-cli -- --sample --json`

No network is required after dependencies are fetched. Recordings stay on the operator machine.

## Motion video

Feature and usage motion artifacts live under `demos/`. Frames are marked simulated data. The HTML packet is the offline replay surface.
