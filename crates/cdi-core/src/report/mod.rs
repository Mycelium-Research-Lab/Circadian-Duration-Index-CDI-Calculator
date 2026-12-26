// Purpose:         Build the report model used by JSON and PDF export.
// Requirement IDs: REQ-PDF
// Invariants:      Locked author, methodology, and CDI fields stay on the report.
// Failure Modes:   A missing subject response yields an empty subject list rather than a panic.
//! Report model and PDF bytes from the same result model as on-screen scores.

mod pdf;

use serde::{Deserialize, Serialize};

use crate::application::AnalyzeResponse;
use crate::baseline::{BaselineCompare, BaselineRecord};
use crate::cohort::CohortResult;
use crate::intake::SkipRecord;

pub use pdf::render_pdf;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReportSubject {
    pub subject_id: String,
    pub cdi: f64,
    pub period_hours: f64,
    pub consolidation: String,
    pub ml_summary: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReportModel {
    pub title: String,
    pub methods_note: String,
    pub cohort_cover: bool,
    pub subjects: Vec<ReportSubject>,
    pub skipped: Vec<SkipRecord>,
    pub baseline_note: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildReportRequest {
    #[serde(default)]
    pub subject_id: Option<String>,
    #[serde(default)]
    pub response: Option<AnalyzeResponse>,
    #[serde(default)]
    pub cohort: Option<CohortResult>,
    #[serde(default)]
    pub baseline: Option<BaselineRecord>,
    #[serde(default)]
    pub comparison: Option<BaselineCompare>,
}

fn ml_summary(response: &AnalyzeResponse) -> String {
    let label = response
        .ml
        .pattern
        .primary
        .get("label")
        .and_then(|v| v.as_str())
        .unwrap_or(response.ml.pattern.unsupervised.label.as_str());
    format!(
        "ML summary: pattern {label}; schema {}",
        response.ml.features.schema_version
    )
}

fn subject_from_response(subject_id: String, response: &AnalyzeResponse) -> ReportSubject {
    ReportSubject {
        subject_id,
        cdi: response.cdi.as_ref().map(|c| c.cdi).unwrap_or(0.0),
        period_hours: response.period_hours,
        consolidation: response
            .cdi
            .as_ref()
            .map(|c| c.consolidation.as_str().to_string())
            .unwrap_or_else(|| "Weak/Absent".into()),
        ml_summary: ml_summary(response),
    }
}

pub fn build_report(request: BuildReportRequest) -> ReportModel {
    let methods_note =
        "Methods note: V5.0.0 keeps the v4.0.1 CDI, period, and ML golden path on animal recordings.".to_string();
    let baseline_note = match (&request.baseline, &request.comparison) {
        (Some(baseline), Some(cmp)) => Some(format!(
            "Baseline comparison: baseline CDI {:.6}; delta CDI {:.6}; delta period {:.3} h; drift {}; settings mismatch {}",
            baseline.result.cdi, cmp.delta_cdi, cmp.delta_period_hours, cmp.drift, cmp.settings_mismatch
        )),
        (Some(baseline), None) => Some(format!("Baseline comparison: baseline CDI {:.6}", baseline.result.cdi)),
        _ => None,
    };
    if let Some(cohort) = request.cohort {
        let subjects = cohort
            .subjects
            .iter()
            .map(|s| subject_from_response(s.subject_id.clone(), &s.response))
            .collect();
        return ReportModel {
            title: "CDI cohort lab report".into(),
            methods_note,
            cohort_cover: true,
            subjects,
            skipped: cohort.skipped,
            baseline_note,
        };
    }
    let subjects = match request.response.as_ref() {
        Some(response) => vec![subject_from_response(
            request.subject_id.unwrap_or_else(|| "subject".into()),
            response,
        )],
        None => Vec::new(),
    };
    ReportModel {
        title: "CDI lab report".into(),
        methods_note,
        cohort_cover: false,
        subjects,
        skipped: Vec::new(),
        baseline_note,
    }
}
