// Purpose:         Fuzz baseline JSON parse with untrusted bytes.
// Requirement IDs: REQ-BASELINE
// Invariants:      Corrupt JSON and unknown schema versions are rejected.
// Failure Modes:   A panic fails the target. Scoring stays independent of a bad baseline file.

#![no_main]

use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    let text = String::from_utf8_lossy(data);
    let _ = cdi_core::parse_baseline_json(&text);
});
