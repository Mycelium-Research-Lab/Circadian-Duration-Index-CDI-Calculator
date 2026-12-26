#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
// Purpose:         main.rs for CDI Calculator V5.
// Requirement IDs: REQ-SURFACES
// Invariants:      Keep v4 CDI math and glossary labels. No network at runtime.
// Failure Modes:   Invalid input fails closed or leaves prior state. Parsers do not panic.
#![deny(warnings)]
#![deny(unsafe_code)]

fn main() {
    if let Err(err) = cdi_calculator_lib::run() {
        eprintln!("{err}");
        std::process::exit(1);
    }
}
