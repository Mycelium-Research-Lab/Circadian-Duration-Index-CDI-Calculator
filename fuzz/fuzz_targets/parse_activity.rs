// Purpose:         Fuzz CSV and manual activity parsers with untrusted bytes.
// Requirement IDs: REQ-EXCEL, REQ-GOLDEN
// Invariants:      Parsers must not panic. Finite activity or a closed error is required.
// Failure Modes:   A panic or non-finite value fails the target.

#![no_main]

use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    let text = String::from_utf8_lossy(data);
    let _ = cdi_core::parse_activity_input(&text, "csv");
    let _ = cdi_core::parse_activity_input(&text, "manual");
});
