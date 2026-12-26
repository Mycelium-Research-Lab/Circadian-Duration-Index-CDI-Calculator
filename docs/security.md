# Security

The CDI Calculator runs offline. The engine never opens a network socket.

## Operation

- Pages, Tauri, and CLI process files locally.
- Nothing is uploaded.
- No secrets belong in this repository.
- Errors stay local and use a reference ID of the form `CDI-ERR-YYYYMMDD-HHMMSS-NN`. The UI never shows a raw stack trace.

## Supply chain

- `Cargo.lock` and `package-lock.json` are committed.
- CI runs `cargo audit` and `cargo deny`.
- `deny.toml` allows GPL-3.0 for this repo only. That exception is ADR-001 in `DECISIONS.md`.
- SBOM output lives in `sbom/`.

## Parsers

CSV, Excel, baseline JSON, and supervised model JSON are untrusted. Phase 5 covers those parsers with cargo-fuzz targets in `fuzz/fuzz_targets` for `parse_activity`, `parse_workbook`, `parse_baseline`, and `load_supervised`. `tests/edge/parsers.rs` remains additional stable-toolchain coverage. Adversarial and pentest checks run only against Mycelium-owned local builds.

## SAST

Named SAST for Verification Tier 1: `cargo clippy --workspace --all-targets -- -D warnings` plus `cargo audit`.

## Data

Public sample data and operator-owned recordings only. No FERPA, HIPAA, CUI, or PII store.
