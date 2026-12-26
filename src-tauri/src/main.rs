#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
// Purpose:         Start the Tauri desktop process and register IPC handlers.
// Requirement IDs: REQ-SURFACES
// Invariants:      The window loads the local frontend. No network is required at runtime.
// Failure Modes:   A host startup error is returned. Scoring stays in cdi-core.
#![deny(warnings)]
#![deny(unsafe_code)]

fn main() {
    if let Err(err) = cdi_calculator_lib::run() {
        eprintln!("{err}");
        std::process::exit(1);
    }
}
