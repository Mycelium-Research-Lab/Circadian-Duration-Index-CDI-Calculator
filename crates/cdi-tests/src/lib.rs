#![deny(warnings)]
// Purpose:         Host the CDI integration, golden-lock, and parser edge tests.
// Requirement IDs: REQ-SURFACES, REQ-GOLDEN
// Invariants:      Tests call the same engine APIs as the CLI, WASM, and Tauri hosts.
// Failure Modes:   A golden mismatch or parser panic fails the test. Production crates stay separate.
#![forbid(unsafe_code)]
//! Test-only crate. Production code stays in cdi-core, cdi-cli, cdi-wasm, and src-tauri.
