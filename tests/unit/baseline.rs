// Purpose:         Lock baseline schema round-trip, drift rules, and settings mismatch.
// Requirement IDs: REQ-BASELINE
// Invariants:      Only schemaVersion 1 is accepted. Drift uses the locked CDI delta.
// Failure Modes:   Corrupt JSON or the wrong schema fails the assertion.
use cdi_core::{
    analyze_activity, baseline_from_result, compare_baseline, parse_baseline_json, AnalyzeRequest,
    BaselineFromResultRequest, BaselineSettings, CompareBaselineRequest,
};

fn sample_response() -> cdi_core::AnalyzeResponse {
    analyze_activity(AnalyzeRequest {
        load_sample: true,
        seed: Some(42),
        ..AnalyzeRequest::default()
    })
    .unwrap()
}

fn settings() -> BaselineSettings {
    BaselineSettings {
        strong_threshold: 0.33,
        moderate_threshold: 0.66,
        period_hours: Some(24.0),
        auto_non24_period: true,
        enable_period_lengthening: false,
        artifacts_on: false,
    }
}

#[test]
fn schema_v1_round_trip_and_reject_other() {
    let response = sample_response();
    let record = baseline_from_result(BaselineFromResultRequest {
        response: response.clone(),
        settings: settings(),
        saved_at: "2026-12-26T16:00:00-05:00".into(),
        time_zone: "America/New_York".into(),
    })
    .unwrap();
    let json = serde_json::to_string(&record).unwrap();
    let parsed = parse_baseline_json(&json).unwrap();
    assert_eq!(parsed.schema_version, "1");
    let bad = json.replace("\"schemaVersion\":\"1\"", "\"schemaVersion\":\"2\"");
    assert!(parse_baseline_json(&bad).is_err());
}

#[test]
fn drift_rules_and_settings_mismatch() {
    let response = sample_response();
    let record = baseline_from_result(BaselineFromResultRequest {
        response: response.clone(),
        settings: settings(),
        saved_at: "2026-12-26T16:00:00-05:00".into(),
        time_zone: "America/New_York".into(),
    })
    .unwrap();
    let same = compare_baseline(CompareBaselineRequest {
        current: response.clone(),
        baseline: record.clone(),
        settings: settings(),
    })
    .unwrap();
    assert!(!same.drift);
    assert!(!same.settings_mismatch);
    assert!((same.delta_cdi).abs() < 1e-12);

    let mut drifted = record.clone();
    drifted.result.cdi -= 0.01;
    let cmp = compare_baseline(CompareBaselineRequest {
        current: response.clone(),
        baseline: drifted,
        settings: settings(),
    })
    .unwrap();
    assert!(cmp.drift);

    let mut other = settings();
    other.strong_threshold = 0.34;
    let mismatch = compare_baseline(CompareBaselineRequest {
        current: response,
        baseline: record,
        settings: other,
    })
    .unwrap();
    assert!(mismatch.settings_mismatch);
    assert!(!mismatch.drift);
}
