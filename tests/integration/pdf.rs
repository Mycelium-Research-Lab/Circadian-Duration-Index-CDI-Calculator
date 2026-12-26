// Purpose:         pdf.rs for CDI Calculator V5.
// Requirement IDs: REQ-PDF
// Invariants:      Keep v4 CDI math and glossary labels. No network at runtime.
// Failure Modes:   Invalid input fails closed or leaves prior state. Parsers do not panic.
use cdi_core::{analyze_activity, build_report, render_pdf, AnalyzeRequest, BuildReportRequest};

#[test]
fn single_subject_pdf_contains_locked_fields() {
    let response = analyze_activity(AnalyzeRequest {
        load_sample: true,
        seed: Some(42),
        ..AnalyzeRequest::default()
    })
    .unwrap();
    let model = build_report(BuildReportRequest {
        subject_id: Some("sample".into()),
        response: Some(response),
        cohort: None,
        baseline: None,
        comparison: None,
    });
    let pdf = render_pdf(&model);
    let text = String::from_utf8_lossy(&pdf).replace("\\(", "(").replace("\\)", ")");
    assert!(text.starts_with("%PDF"));
    assert!(text.contains("CDI"));
    assert!(text.contains("Period"));
    assert!(text.contains("Consolidation"));
    assert!(text.contains("ML summary"));
    assert!(text.contains("v4.0.1"));
    assert!(text.contains("Circadian Duration Index (CDI) Calculator"));
    assert!(text.contains("Tool created by Joey Taylor | Methodology by Dr. Melissa E. Richardson PhD"));
    assert!(text.contains("Subject sample"));
    assert!(text.contains("V5.0.0"));
}

#[test]
fn cohort_pdf_has_cover_and_skips() {
    let response = analyze_activity(AnalyzeRequest {
        load_sample: true,
        seed: Some(42),
        ..AnalyzeRequest::default()
    })
    .unwrap();
    let cohort = cdi_core::score_cohort(cdi_core::ScoreCohortRequest {
        subjects: vec![cdi_core::intake::CohortSubject {
            subject_id: "A".into(),
            activity: response.parsed.activity.clone(),
        }],
        skipped: vec![cdi_core::intake::SkipRecord {
            subject_id: "Z".into(),
            reason: "bad".into(),
        }],
        settings: cdi_core::CohortSettings {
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
    let model = build_report(BuildReportRequest {
        subject_id: None,
        response: None,
        cohort: Some(cohort),
        baseline: None,
        comparison: None,
    });
    let text = String::from_utf8_lossy(&render_pdf(&model)).into_owned();
    assert!(text.contains("Cohort cover page"));
    assert!(text.contains("Skipped subjects"));
    assert!(text.contains("Z"));
}
