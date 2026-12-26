// Purpose:         Fuzz supervised model JSON loading with untrusted bytes.
// Requirement IDs: REQ-GOLDEN
// Invariants:      The loader rejects non-objects and incomplete models without panicking.
// Failure Modes:   A panic fails the target. Invalid JSON stays an error.

#![no_main]

use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    if let Ok(value) = serde_json::from_slice::<serde_json::Value>(data) {
        let _ = cdi_core::load_supervised_model(&value);
    }
});
