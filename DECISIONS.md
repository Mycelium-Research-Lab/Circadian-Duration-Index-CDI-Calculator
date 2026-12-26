# DECISIONS.md

Architecture Decision Records for the CDI Calculator V5 rewrite.

## ADR-001 Keep GPL-3.0

Status: accepted
Date: 2026-12-26

The convention bans GPL and AGPL for GovCon deliverables. This repository is a public research tool that already ships under GPL-3.0. Joey locked: keep GPL-3.0.

`cargo deny` allows GPL-3.0 for this repo only. New dependencies still cannot introduce AGPL or other banned licenses.

## ADR-002 Verification Tier 1

Status: accepted
Date: 2026-12-26

V5 uses Verification Tier 1 Standard. Kani and Verus are out of scope. Golden lock, unit/integration/edge tests, clippy, audit, deny, SAST, cargo-fuzz parser targets, and reviewer gates are the ship evidence. `tests/edge/parsers.rs` stays as additional stable-toolchain coverage.

## ADR-003 Extra directories crates/ and src-tauri/

Status: accepted
Date: 2026-12-26

The convention root layout names `src/` as production source. This repo is a Rust workspace plus a Tauri app. `crates/` holds `cdi-core`, `cdi-cli`, and `cdi-wasm`. `src-tauri/` holds the Windows adapter. Convention root `src/` stays the React UI.

If workspace `[[test]]` cannot depend on `cdi-core` cleanly, `crates/cdi-tests` is allowed. `tests/unit`, `tests/integration`, and `tests/edge` remain the source of truth.

## ADR-004 Pin Rust 1.101.0

Status: accepted
Date: 2026-12-26

The plan named rustc 1.83.0. That toolchain cannot resolve Tauri dependency `atk` 0.19.0 because the crate requires edition2024. This rewrite pins 1.101.0 with rustfmt, clippy, and `wasm32-unknown-unknown`.

## ADR-005 Golden JSON comparison round-trip

Status: accepted
Date: 2026-12-26

`serde_json::to_value` keeps original f64 bits. Parsing a golden file reconstructs f64 from decimal text, so last-digit JSON numbers can differ by 1 ULP even when the engine is unchanged. Golden lock serializes the live result to JSON text and parses it before comparison.

Windows and Linux libm can also differ by 1-2 ULP on ML sin/cos features, including last digits inside the ML CSV export string. CDI, period, and consolidation stay exact. ML golden comparison allows 1e-12 relative drift on those floats. That bound is far tighter than a real algorithm change.

## ADR-006 Duplicate crate skip list

Status: accepted
Date: 2026-12-26

`deny.toml` sets `multiple-versions = "deny"`. The Tauri and Excel dependency graph still pulls more than one version of `base64`, `cfb`, `getrandom`, `miniz_oxide`, `r-efi`, `syn`, `system-deps`, `thiserror`, `thiserror-impl`, `windows-link`, and `windows-sys`. Those crate names are the skip list. No other duplicates are allowed.

## ADR-007 Macro-generated unsafe in WASM and Tauri

Status: accepted
Date: 2026-12-26

`cdi-core` and `cdi-cli` use `#![forbid(unsafe_code)]`. `cdi-wasm` and the Tauri adapter use `#![deny(unsafe_code)]` because `wasm-bindgen` and Tauri macros expand `unsafe` blocks. Hand-written `unsafe` remains denied.

## ADR-008 cargo-fuzz outside the product workspace

Status: accepted
Date: 2026-12-26

Parser fuzz targets live in `fuzz/` and are excluded from the product workspace. `cargo-fuzz` needs nightly. The product pin stays Rust 1.101.0. CI job `parser-fuzz` runs 2000 iterations per target: `parse_activity`, `parse_workbook`, `parse_baseline`, and `load_supervised`. `tests/edge/parsers.rs` remains.
