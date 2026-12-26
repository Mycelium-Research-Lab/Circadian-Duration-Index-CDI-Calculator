// Purpose:         Score every cohort subject with one settings set and a skip list.
// Requirement IDs: REQ-COHORT
// Invariants:      Unscoreable subjects are skipped. An empty keep list fails the cohort.
// Failure Modes:   Per-subject engine errors become skip reasons. The cohort error lists them.
//! Cohort scoring with shared settings, baseline drift, and skip list.

use serde::{Deserialize, Serialize};

use crate::application::{analyze_activity, AnalyzeRequest, AnalyzeResponse};
use crate::baseline::{compare_baseline, BaselineRecord, BaselineSettings, CompareBaselineRequest};
use crate::domain::DomainError;
use crate::intake::{CohortSubject, SkipRecord};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CohortSettings {
    pub strong_threshold: f64,
    pub moderate_threshold: f64,
    pub period_hours: Option<f64>,
    pub auto_non24_period: bool,
    pub enable_period_lengthening: bool,
    pub artifacts_on: bool,
}

impl From<&CohortSettings> for BaselineSettings {
    fn from(value: &CohortSettings) -> Self {
        Self {
            strong_threshold: value.strong_threshold,
            moderate_threshold: value.moderate_threshold,
            period_hours: value.period_hours,
            auto_non24_period: value.auto_non24_period,
            enable_period_lengthening: value.enable_period_lengthening,
            artifacts_on: value.artifacts_on,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScoreCohortRequest {
    pub subjects: Vec<CohortSubject>,
    #[serde(default)]
    pub skipped: Vec<SkipRecord>,
    pub settings: CohortSettings,
    #[serde(default)]
    pub baseline: Option<BaselineRecord>,
    #[serde(default)]
    pub seed: Option<u32>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CohortRow {
    pub subject_id: String,
    pub cdi: f64,
    pub period_hours: f64,
    pub consolidation: String,
    pub baseline_cdi: Option<f64>,
    pub delta_cdi: Option<f64>,
    pub drift: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScoredSubject {
    pub subject_id: String,
    pub response: AnalyzeResponse,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CohortResult {
    pub rows: Vec<CohortRow>,
    pub skipped: Vec<SkipRecord>,
    pub subjects: Vec<ScoredSubject>,
}

fn request_for(activity: Vec<f64>, settings: &CohortSettings, seed: u32) -> AnalyzeRequest {
    AnalyzeRequest {
        activity: Some(activity),
        input_kind: Some("activity".into()),
        strong_threshold: Some(settings.strong_threshold),
        moderate_threshold: Some(settings.moderate_threshold),
        period_hours: settings.period_hours,
        auto_non24_period: Some(settings.auto_non24_period),
        enable_period_lengthening: Some(settings.enable_period_lengthening),
        artifact_detection_enabled: settings.artifacts_on,
        seed: Some(seed),
        ..AnalyzeRequest::default()
    }
}

fn cohort_row(
    subject_id: &str,
    response: &AnalyzeResponse,
    baseline: Option<&BaselineRecord>,
    settings: &CohortSettings,
) -> CohortRow {
    let cdi = response.cdi.as_ref().map(|c| c.cdi).unwrap_or(f64::NAN);
    let consolidation = response
        .cdi
        .as_ref()
        .map(|c| c.consolidation.as_str().to_string())
        .unwrap_or_else(|| "Weak/Absent".into());
    let mut baseline_cdi = None;
    let mut delta_cdi = None;
    let mut drift = false;
    if let Some(record) = baseline {
        if let Ok(cmp) = compare_baseline(CompareBaselineRequest {
            current: response.clone(),
            baseline: record.clone(),
            settings: BaselineSettings::from(settings),
        }) {
            baseline_cdi = Some(record.result.cdi);
            delta_cdi = Some(cmp.delta_cdi);
            drift = cmp.drift;
        }
    }
    CohortRow {
        subject_id: subject_id.to_string(),
        cdi,
        period_hours: response.period_hours,
        consolidation,
        baseline_cdi,
        delta_cdi,
        drift,
    }
}

pub fn score_cohort(request: ScoreCohortRequest) -> Result<CohortResult, DomainError> {
    let seed = request.seed.unwrap_or(42);
    let mut rows = Vec::new();
    let mut subjects = Vec::new();
    let mut skipped = request.skipped;
    for subject in request.subjects {
        if subject.activity.is_empty() || crate::domain::detect_days_from_data(&subject.activity).is_none() {
            skipped.push(SkipRecord {
                subject_id: subject.subject_id,
                reason: "unscoreable".into(),
            });
            continue;
        }
        match analyze_activity(request_for(subject.activity, &request.settings, seed)) {
            Ok(response) => {
                rows.push(cohort_row(
                    &subject.subject_id,
                    &response,
                    request.baseline.as_ref(),
                    &request.settings,
                ));
                subjects.push(ScoredSubject {
                    subject_id: subject.subject_id,
                    response,
                });
            }
            Err(err) => skipped.push(SkipRecord {
                subject_id: subject.subject_id,
                reason: err.to_string(),
            }),
        }
    }
    if rows.is_empty() {
        return Err(DomainError::invalid(format!(
            "every subject skipped: {}",
            skipped
                .iter()
                .map(|s| format!("{} ({})", s.subject_id, s.reason))
                .collect::<Vec<_>>()
                .join(", ")
        )));
    }
    Ok(CohortResult {
        rows,
        skipped,
        subjects,
    })
}
