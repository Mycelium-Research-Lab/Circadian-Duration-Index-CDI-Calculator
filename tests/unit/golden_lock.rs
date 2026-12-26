// Purpose:         Compare current engine JSON to the locked v4.0.1 golden files.
// Requirement IDs: REQ-GOLDEN
// Invariants:      CDI, period, and workflow outputs stay bit-identical except allowed ML CSV ULP drift.
// Failure Modes:   Any golden mismatch fails the test.
use cdi_core::{analyze_activity, parse_activity_input, AnalyzeRequest};
use std::fs;
use std::path::PathBuf;

fn golden_path(name: &str) -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../..")
        .join("tests/golden")
        .join(name)
}

fn load_golden(name: &str) -> serde_json::Value {
    let path = golden_path(name);
    let text = fs::read_to_string(&path).unwrap_or_else(|_| panic!("missing {}", path.display()));
    serde_json::from_str(&text).expect("golden json")
}

fn sample_request() -> AnalyzeRequest {
    AnalyzeRequest {
        load_sample: true,
        seed: Some(42),
        ..AnalyzeRequest::default()
    }
}

fn analyze_to_value(request: AnalyzeRequest) -> serde_json::Value {
    let response = analyze_activity(request).expect("analyze");
    // Round-trip through JSON text so live f64 values match golden files parsed from decimal text.
    let text = serde_json::to_string(&response).expect("json text");
    serde_json::from_str(&text).expect("json")
}

/// Windows and Linux libm can differ by 1-2 ULP on ML sin/cos features.
/// CDI itself stays exact. 1e-12 relative is far tighter than a real algorithm change.
fn numbers_close(x: f64, y: f64) -> bool {
    x == y || (x - y).abs() <= 1e-12 * x.abs().max(y.abs()).max(1.0)
}

/// ML export CSV is stored as a string, so ULP drift also appears as last-digit text.
fn csv_text_close(left: &str, right: &str) -> bool {
    if left == right {
        return true;
    }
    let left_lines: Vec<&str> = left.lines().collect();
    let right_lines: Vec<&str> = right.lines().collect();
    if left_lines.len() != right_lines.len() {
        return false;
    }
    left_lines.iter().zip(right_lines).all(|(a, b)| {
        let ac: Vec<&str> = a.split(',').collect();
        let bc: Vec<&str> = b.split(',').collect();
        ac.len() == bc.len()
            && ac.iter().zip(bc).all(|(x, y)| {
                if *x == y {
                    true
                } else {
                    match (x.parse::<f64>(), y.parse::<f64>()) {
                        (Ok(xf), Ok(yf)) => numbers_close(xf, yf),
                        _ => false,
                    }
                }
            })
    })
}

fn json_close(left: &serde_json::Value, right: &serde_json::Value) -> bool {
    match (left, right) {
        (serde_json::Value::Number(a), serde_json::Value::Number(b)) => match (a.as_f64(), b.as_f64()) {
            (Some(x), Some(y)) => numbers_close(x, y),
            _ => a == b,
        },
        (serde_json::Value::String(a), serde_json::Value::String(b)) => csv_text_close(a, b),
        (serde_json::Value::Array(a), serde_json::Value::Array(b)) => {
            a.len() == b.len() && a.iter().zip(b).all(|(x, y)| json_close(x, y))
        }
        (serde_json::Value::Object(a), serde_json::Value::Object(b)) => {
            a.len() == b.len() && a.iter().all(|(k, v)| b.get(k).is_some_and(|w| json_close(v, w)))
        }
        _ => left == right,
    }
}

fn assert_json_close(left: &serde_json::Value, right: &serde_json::Value) {
    assert!(
        json_close(left, right),
        "ML golden mismatch beyond 1e-12 relative tolerance, including CSV export text"
    );
}

const MANUAL_72: &str = "45 35 24 65 65 24 56 35 35 56 24 14 54 54 35 32 24 24 32 15 35 56 45 45 43 43 43 67 67 35 54 35 35 33 33 35 45 35 35 33 6 6 23 6 6 3 3 3 4 4 4 5 5 5 1 1 1 2 2 2 3 3 3 67 56 56 78 78 78 65 65 65";

#[test]
fn sample_csv_matches_v4_golden() {
    let golden = load_golden("sample-v4.json");
    let current = analyze_to_value(sample_request());
    assert_eq!(current["cdi"], golden["cdi"]);
    assert_eq!(current["periodHours"], golden["periodHours"]);
    assert_eq!(current["detectedPeriod"], golden["detectedPeriod"]);
    assert_json_close(&current["ml"], &golden["ml"]);
    assert_eq!(current["thresholds"], golden["thresholds"]);
}

#[test]
fn default_thresholds_stay_mouse_v4() {
    let current = analyze_to_value(sample_request());
    assert_eq!(current["thresholds"]["strong"], 0.33);
    assert_eq!(current["thresholds"]["moderate"], 0.66);
}

#[test]
fn manual_workflow_matches_v4_golden() {
    let golden = load_golden("manual-v4.json");
    let parsed = parse_activity_input(MANUAL_72, "manual").expect("manual parse");
    let current = analyze_to_value(AnalyzeRequest {
        activity: Some(parsed.activity),
        input_kind: Some("manual".into()),
        seed: Some(42),
        ..AnalyzeRequest::default()
    });
    assert_eq!(current["cdi"], golden["cdi"]);
    assert_eq!(current["periodHours"], golden["periodHours"]);
    assert_json_close(&current["ml"], &golden["ml"]);
    assert_eq!(current["parsed"]["activity"], golden["parsed"]["activity"]);
}

#[test]
fn csv_workflow_matches_sample_golden() {
    let golden = load_golden("sample-v4.json");
    let csv = fs::read_to_string(golden_path("sample.csv")).expect("sample.csv");
    let current = analyze_to_value(AnalyzeRequest {
        csv_text: Some(csv),
        input_kind: Some("csv".into()),
        seed: Some(42),
        ..AnalyzeRequest::default()
    });
    assert_eq!(current["cdi"], golden["cdi"]);
    assert_json_close(&current["ml"], &golden["ml"]);
}

#[test]
fn paper_48_matches_v4_golden() {
    let golden = load_golden("paper-48-v4.json");
    let mut data = vec![1.0; 48];
    for i in 0..16 {
        data[(36 + i) % 48] = 50.0;
    }
    let current = analyze_to_value(AnalyzeRequest {
        activity: Some(data),
        resolution_minutes: Some(30),
        n_days: Some(1),
        seed: Some(42),
        ..AnalyzeRequest::default()
    });
    assert_eq!(current["cdi"]["cdi"], golden["cdi"]);
    assert_eq!(current["cdi"]["consolidation"], golden["consolidation"]);
    assert_eq!(current["cdi"]["periodHours"], golden["periodHours"]);
}

#[test]
fn sample_period_matches_v4_golden() {
    let golden = load_golden("period-v4.json");
    let current = analyze_to_value(sample_request());
    assert_eq!(current["periodHours"], golden["periodHours"]);
    assert_eq!(current["periodMode"], golden["periodMode"]);
    assert_eq!(current["phaseShiftApplied"], golden["phaseShiftApplied"]);
    assert_eq!(current["detectedPeriod"], golden["detectedPeriod"]);
}

#[test]
fn phase_shift_matches_v4_golden() {
    let golden = load_golden("phase-shift-v4.json");
    let current = analyze_to_value(AnalyzeRequest {
        load_sample: true,
        seed: Some(42),
        enable_period_lengthening: Some(true),
        ..AnalyzeRequest::default()
    });
    assert_eq!(current["cdi"], golden["cdi"]);
    assert_eq!(current["periodHours"], golden["periodHours"]);
    assert_eq!(current["phaseShiftApplied"], golden["phaseShiftApplied"]);
    assert_json_close(&current["ml"], &golden["ml"]);
}

#[test]
fn sample_ml_schema_stays_v1() {
    let current = analyze_to_value(sample_request());
    assert_eq!(current["ml"]["features"]["schemaVersion"], "1.0");
}

#[test]
fn known_sample_cdi_sanity() {
    let current = analyze_to_value(sample_request());
    let cdi = current["cdi"]["cdi"].as_f64().expect("cdi");
    assert!((cdi - 0.7083333333333334).abs() < 1e-12);
}

#[test]
fn ml_export_csv_text_allows_ulp_last_digits() {
    let live = serde_json::json!({
        "export": { "csv": "feature,value\n" }
    });
    let golden = serde_json::json!({
        "export": { "csv": "feature,value\n" }
    });
    assert_json_close(&live, &golden);

    let live_ulp = serde_json::json!({
        "export": { "csv": "feature,value\n3.8252711533929027,0.2950951159288547\n" }
    });
    let golden_ulp = serde_json::json!({
        "export": { "csv": "feature,value\n3.825271153392902,0.2950951159288545\n" }
    });
    assert_json_close(&live_ulp, &golden_ulp);

    let live_real = serde_json::json!({
        "export": { "csv": "feature,value\n3.83,0.30\n" }
    });
    assert!(!json_close(&live_real, &golden_ulp));
}
