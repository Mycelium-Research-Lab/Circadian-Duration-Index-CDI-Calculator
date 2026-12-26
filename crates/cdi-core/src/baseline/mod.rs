// Purpose:         Store one baseline record and compare a later score against it.
// Requirement IDs: REQ-BASELINE
// Invariants:      Only schemaVersion 1 is valid. Drift uses CDI and period deltas.
// Failure Modes:   Corrupt JSON or a settings mismatch fails closed or is labeled.
// Bounded Context: Baseline
//! Baseline serialize, deserialize, and compare. No disk I/O.

use serde::{Deserialize, Serialize};

use crate::application::{AnalyzeRequest, AnalyzeResponse};
use crate::domain::DomainError;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BaselineSettings {
    pub strong_threshold: f64,
    pub moderate_threshold: f64,
    pub period_hours: Option<f64>,
    pub auto_non24_period: bool,
    pub enable_period_lengthening: bool,
    pub artifacts_on: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BaselineResult {
    pub cdi: f64,
    pub period_hours: f64,
    pub consolidation: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BaselineMl {
    pub pattern_primary: Option<String>,
    pub features: Option<serde_json::Value>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BaselineRecord {
    pub schema_version: String,
    pub app_version: String,
    pub saved_at: String,
    pub time_zone: String,
    pub settings: BaselineSettings,
    pub result: BaselineResult,
    pub ml: BaselineMl,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BaselineCompare {
    pub delta_cdi: f64,
    pub delta_period_hours: f64,
    pub drift: bool,
    pub settings_mismatch: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BaselineFromResultRequest {
    pub response: AnalyzeResponse,
    pub settings: BaselineSettings,
    pub saved_at: String,
    pub time_zone: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompareBaselineRequest {
    pub current: AnalyzeResponse,
    pub baseline: BaselineRecord,
    pub settings: BaselineSettings,
}

fn round_to(value: f64, decimals: i32) -> f64 {
    let factor = 10f64.powi(decimals);
    (value * factor).round() / factor
}

pub fn parse_baseline_json(text: &str) -> Result<BaselineRecord, DomainError> {
    let value: serde_json::Value =
        serde_json::from_str(text).map_err(|e| DomainError::invalid(format!("corrupt baseline: {e}")))?;
    let version = value.get("schemaVersion").and_then(|v| v.as_str()).unwrap_or("");
    if version != "1" {
        return Err(DomainError::invalid("baseline schemaVersion must be \"1\""));
    }
    serde_json::from_value(value).map_err(|e| DomainError::invalid(format!("corrupt baseline: {e}")))
}

pub fn baseline_from_result(request: BaselineFromResultRequest) -> Result<BaselineRecord, DomainError> {
    let cdi = request
        .response
        .cdi
        .as_ref()
        .ok_or_else(|| DomainError::invalid("cannot store a baseline without a CDI score"))?;
    Ok(BaselineRecord {
        schema_version: "1".into(),
        app_version: request.response.version.clone(),
        saved_at: request.saved_at,
        time_zone: request.time_zone,
        settings: request.settings,
        result: BaselineResult {
            cdi: cdi.cdi,
            period_hours: request.response.period_hours,
            consolidation: cdi.consolidation.as_str().to_string(),
        },
        ml: BaselineMl {
            pattern_primary: request
                .response
                .ml
                .pattern
                .primary
                .get("label")
                .and_then(|v| v.as_str())
                .map(str::to_string)
                .or_else(|| Some(request.response.ml.pattern.unsupervised.label.clone())),
            features: serde_json::to_value(&request.response.ml.features.features).ok(),
        },
    })
}

pub fn settings_from_request(request: &AnalyzeRequest, response: &AnalyzeResponse) -> BaselineSettings {
    BaselineSettings {
        strong_threshold: request.strong_threshold.unwrap_or(response.thresholds.strong),
        moderate_threshold: request.moderate_threshold.unwrap_or(response.thresholds.moderate),
        period_hours: Some(response.period_hours),
        auto_non24_period: request.auto_non24_period.unwrap_or(true),
        enable_period_lengthening: response.phase_shift_applied,
        artifacts_on: request.artifact_detection_enabled,
    }
}

fn settings_match(stored: &BaselineSettings, current: &BaselineSettings) -> bool {
    round_to(stored.strong_threshold, 4) == round_to(current.strong_threshold, 4)
        && round_to(stored.moderate_threshold, 4) == round_to(current.moderate_threshold, 4)
        && stored.auto_non24_period == current.auto_non24_period
        && stored.enable_period_lengthening == current.enable_period_lengthening
        && stored.artifacts_on == current.artifacts_on
        && match (stored.period_hours, current.period_hours) {
            (None, None) => true,
            (Some(a), Some(b)) => round_to(a, 1) == round_to(b, 1),
            _ => false,
        }
}

pub fn compare_baseline(request: CompareBaselineRequest) -> Result<BaselineCompare, DomainError> {
    let current_cdi = request
        .current
        .cdi
        .as_ref()
        .ok_or_else(|| DomainError::invalid("current result has no CDI score"))?;
    let delta_cdi = current_cdi.cdi - request.baseline.result.cdi;
    let delta_period_hours = request.current.period_hours - request.baseline.result.period_hours;
    let drift = delta_cdi.abs() >= 0.001
        || current_cdi.consolidation.as_str() != request.baseline.result.consolidation
        || delta_period_hours.abs() >= 0.1;
    Ok(BaselineCompare {
        delta_cdi,
        delta_period_hours,
        drift,
        settings_mismatch: !settings_match(&request.baseline.settings, &request.settings),
    })
}
