// Purpose:         Lock cohort scoring against single-subject CDI for the same settings.
// Requirement IDs: REQ-COHORT
// Invariants:      Every skipped subject fails the cohort when none remain.
// Failure Modes:   A CDI mismatch or unexpected skip fails the test.
use cdi_core::intake::{CohortSubject, SkipRecord};
use cdi_core::{
    analyze_activity, parse_activity_input, score_cohort, AnalyzeRequest, CohortSettings, ScoreCohortRequest,
};

fn sample_activity() -> Vec<f64> {
    parse_activity_input(cdi_core::application::csv_sample(), "csv")
        .unwrap()
        .activity
}

fn settings() -> CohortSettings {
    CohortSettings {
        strong_threshold: 0.33,
        moderate_threshold: 0.66,
        period_hours: Some(24.0),
        auto_non24_period: true,
        enable_period_lengthening: false,
        artifacts_on: false,
    }
}

#[test]
fn two_subjects_share_settings() {
    let activity = sample_activity();
    let result = score_cohort(ScoreCohortRequest {
        subjects: vec![
            CohortSubject {
                subject_id: "A".into(),
                activity: activity.clone(),
            },
            CohortSubject {
                subject_id: "B".into(),
                activity,
            },
        ],
        skipped: vec![SkipRecord {
            subject_id: "bad".into(),
            reason: "empty".into(),
        }],
        settings: settings(),
        baseline: None,
        seed: Some(42),
    })
    .unwrap();
    assert_eq!(result.rows.len(), 2);
    assert_eq!(result.skipped.len(), 1);
    let single = analyze_activity(AnalyzeRequest {
        activity: Some(sample_activity()),
        seed: Some(42),
        strong_threshold: Some(0.33),
        moderate_threshold: Some(0.66),
        enable_period_lengthening: Some(false),
        auto_non24_period: Some(true),
        period_hours: Some(24.0),
        ..AnalyzeRequest::default()
    })
    .unwrap();
    assert!((result.rows[0].cdi - single.cdi.unwrap().cdi).abs() < 1e-12);
    assert!((result.subjects[0].response.cdi.as_ref().unwrap().cdi - result.rows[0].cdi).abs() < 1e-12);
}

#[test]
fn every_subject_skipped_fails() {
    let err = score_cohort(ScoreCohortRequest {
        subjects: vec![CohortSubject {
            subject_id: "empty".into(),
            activity: vec![],
        }],
        skipped: vec![],
        settings: settings(),
        baseline: None,
        seed: Some(42),
    })
    .unwrap_err();
    assert!(err.to_string().contains("every subject skipped"));
}
