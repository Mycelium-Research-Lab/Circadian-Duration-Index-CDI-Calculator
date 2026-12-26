// Purpose:         Lock CLI sample JSON, missing-input failure, and stdin CSV scoring.
// Requirement IDs: REQ-SURFACES
// Invariants:      Sample CDI stays the v4 value. Bare CLI loads the sample.
// Failure Modes:   A non-zero unexpected exit or CDI mismatch fails the test.
use std::process::Command;

fn cli() -> Command {
    Command::new(env!("CARGO_BIN_EXE_cdi-cli"))
}

#[test]
fn sample_json_keeps_v4_cdi() {
    let output = cli().args(["--sample", "--json"]).output().expect("run");
    assert!(output.status.success(), "{}", String::from_utf8_lossy(&output.stderr));
    let value: serde_json::Value = serde_json::from_slice(&output.stdout).expect("json");
    let cdi = value["cdi"]["cdi"].as_f64().expect("cdi");
    assert!((cdi - 0.7083333333333334).abs() < 1e-12);
}

#[test]
fn json_without_input_fails_missing_data() {
    let output = cli().args(["--json"]).output().expect("run");
    assert!(!output.status.success());
    let err = String::from_utf8_lossy(&output.stderr);
    assert!(err.contains("Please provide valid activity data"), "{err}");
}

#[test]
fn bare_cli_loads_sample() {
    let output = cli().output().expect("run");
    assert!(output.status.success(), "{}", String::from_utf8_lossy(&output.stderr));
    let value: serde_json::Value = serde_json::from_slice(&output.stdout).expect("json");
    assert!(value["cdi"]["cdi"].as_f64().is_some());
}

#[test]
fn csv_stdin_scores_sample() {
    let sample = include_str!("../../../tests/golden/sample.csv");
    let mut child = cli()
        .args(["--csv", "-", "--json"])
        .stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .spawn()
        .expect("spawn");
    use std::io::Write;
    child.stdin.as_mut().unwrap().write_all(sample.as_bytes()).unwrap();
    let output = child.wait_with_output().unwrap();
    assert!(output.status.success(), "{}", String::from_utf8_lossy(&output.stderr));
    let value: serde_json::Value = serde_json::from_slice(&output.stdout).expect("json");
    let cdi = value["cdi"]["cdi"].as_f64().expect("cdi");
    assert!((cdi - 0.7083333333333334).abs() < 1e-12);
}
