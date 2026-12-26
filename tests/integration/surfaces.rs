// Purpose:         Lock sample CDI across CSV parse, workbook reject, and shared engine paths.
// Requirement IDs: REQ-SURFACES
// Invariants:      CLI, WASM, and core surfaces share one CDI value.
// Failure Modes:   A surface mismatch or unreadable workbook success fails the test.
//! Same cdi-core commands that Pages WASM, Tauri IPC, and the CLI call.

use cdi_core::{
    analyze_activity, build_report, parse_activity_input, parse_workbook, render_pdf, score_cohort, AnalyzeRequest,
    BuildReportRequest, CohortSettings, ParseWorkbookRequest, ScoreCohortRequest,
};

#[test]
fn sample_score_matches_on_shared_engine() {
    let sample = analyze_activity(AnalyzeRequest {
        load_sample: true,
        seed: Some(42),
        ..AnalyzeRequest::default()
    })
    .unwrap();
    let csv = parse_activity_input(cdi_core::application::csv_sample(), "csv").unwrap();
    let from_csv = analyze_activity(AnalyzeRequest {
        csv_text: Some(cdi_core::application::csv_sample().into()),
        input_kind: Some("csv".into()),
        seed: Some(42),
        ..AnalyzeRequest::default()
    })
    .unwrap();
    assert!((sample.cdi.as_ref().unwrap().cdi - from_csv.cdi.as_ref().unwrap().cdi).abs() < 1e-12);
    assert_eq!(csv.activity, sample.parsed.activity);
}

#[test]
fn pdf_bytes_come_from_the_same_result_model() {
    let response = analyze_activity(AnalyzeRequest {
        load_sample: true,
        seed: Some(42),
        ..AnalyzeRequest::default()
    })
    .unwrap();
    let pdf = render_pdf(&build_report(BuildReportRequest {
        subject_id: Some("sample".into()),
        response: Some(response),
        cohort: None,
        baseline: None,
        comparison: None,
    }));
    assert!(pdf.starts_with(b"%PDF"));
}

#[test]
fn cohort_score_matches_single_subject_cdi() {
    let activity = parse_activity_input(cdi_core::application::csv_sample(), "csv")
        .unwrap()
        .activity;
    let single = analyze_activity(AnalyzeRequest {
        activity: Some(activity.clone()),
        seed: Some(42),
        ..AnalyzeRequest::default()
    })
    .unwrap();
    let cohort = score_cohort(ScoreCohortRequest {
        subjects: vec![cdi_core::intake::CohortSubject {
            subject_id: "sample".into(),
            activity,
        }],
        skipped: vec![],
        settings: CohortSettings {
            strong_threshold: 0.33,
            moderate_threshold: 0.66,
            period_hours: Some(24.0),
            auto_non24_period: true,
            enable_period_lengthening: false,
            artifacts_on: false,
        },
        baseline: None,
        seed: Some(42),
    })
    .unwrap();
    assert!((cohort.rows[0].cdi - single.cdi.unwrap().cdi).abs() < 1e-12);
}

#[test]
fn unreadable_workbook_fails_closed() {
    let err = parse_workbook(ParseWorkbookRequest {
        bytes: b"not-an-excel-file".to_vec(),
        hint: Some("single".into()),
        file_stem: Some("bad".into()),
        cohort_mode: false,
    })
    .unwrap_err();
    assert!(err.to_string().contains("unreadable workbook"));
}
