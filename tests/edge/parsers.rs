// Purpose:         Exercise CSV, workbook, and baseline parsers with hostile bytes.
// Requirement IDs: REQ-EXCEL, REQ-GOLDEN
// Invariants:      Parsers must not panic. Edge coverage stays on the stable toolchain.
// Failure Modes:   A panic or unexpected success on corrupt input fails the test.
//! Boundary and malformed inputs for untrusted parsers.

use cdi_core::{parse_activity_input, parse_baseline_json, parse_workbook, ParseWorkbookRequest};

#[test]
fn empty_csv_is_rejected_or_empty() {
    match parse_activity_input("", "csv") {
        Ok(parsed) => assert!(parsed.activity.is_empty()),
        Err(err) => assert!(!err.to_string().is_empty()),
    }
}

#[test]
fn garbage_csv_does_not_panic() {
    let parsed = parse_activity_input("not,numbers\n@@@\n", "csv");
    if let Ok(value) = parsed {
        assert!(value.activity.iter().all(|v| v.is_finite()));
    }
}

#[test]
fn truncated_xlsx_fails_closed() {
    let err = parse_workbook(ParseWorkbookRequest {
        bytes: b"PK\x03\x04truncated".to_vec(),
        hint: None,
        file_stem: Some("cut".into()),
        cohort_mode: false,
    })
    .unwrap_err();
    assert!(!err.to_string().is_empty());
}

#[test]
fn baseline_rejects_wrong_schema_and_corrupt_json() {
    assert!(parse_baseline_json("{").is_err());
    assert!(parse_baseline_json("{\"schemaVersion\":\"2\"}").is_err());
}

#[test]
fn oversized_manual_text_stays_finite() {
    let text = (0..2000).map(|i| format!("{}", i % 50)).collect::<Vec<_>>().join(" ");
    let parsed = parse_activity_input(&text, "manual").expect("manual parse");
    assert_eq!(parsed.activity.len(), 2000);
    assert!(parsed.activity.iter().all(|v| v.is_finite()));
}

#[test]
fn randomized_parser_bytes_do_not_panic() {
    // Stable-toolchain stand-in for cargo-fuzz: bounded random bytes through each untrusted parser.
    let mut seed = 42u64;
    for _ in 0..64 {
        seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1);
        let len = ((seed >> 32) as usize % 48) + 1;
        let mut bytes = Vec::with_capacity(len);
        for i in 0..len {
            seed = seed.wrapping_mul(6364136223846793005).wrapping_add(i as u64);
            bytes.push((seed >> 24) as u8);
        }
        let text = String::from_utf8_lossy(&bytes);
        let _ = parse_activity_input(&text, "csv");
        let _ = parse_baseline_json(&text);
        let _ = parse_workbook(ParseWorkbookRequest {
            bytes,
            hint: None,
            file_stem: Some("fuzz".into()),
            cohort_mode: false,
        });
    }
}
