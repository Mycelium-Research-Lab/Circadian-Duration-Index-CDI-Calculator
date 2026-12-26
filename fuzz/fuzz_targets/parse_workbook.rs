// Purpose:         Fuzz the Excel workbook parser with untrusted bytes.
// Requirement IDs: REQ-EXCEL
// Invariants:      The parser fails closed. It does not panic on truncated or garbage bytes.
// Failure Modes:   A panic fails the target. Documented layouts still parse.

#![no_main]

use cdi_core::ParseWorkbookRequest;
use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    let _ = cdi_core::parse_workbook(ParseWorkbookRequest {
        bytes: data.to_vec(),
        hint: None,
        file_stem: Some("fuzz".into()),
        cohort_mode: false,
    });
    let _ = cdi_core::parse_workbook(ParseWorkbookRequest {
        bytes: data.to_vec(),
        hint: None,
        file_stem: Some("fuzz".into()),
        cohort_mode: true,
    });
});
