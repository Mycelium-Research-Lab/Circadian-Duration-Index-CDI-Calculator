// Purpose:         Define CircadianFeatures, export rows, and schema metadata.
// Requirement IDs: REQ-GOLDEN
// Invariants:      Schema version stays 1.0. Feature names stay the locked list.
// Failure Modes:   Serialization uses camelCase. Missing optional metrics stay nullable.
// Bounded Context: ML
//! Feature schema v1.0 names, descriptions, and extracted-feature types.

use serde::{Deserialize, Serialize};

use crate::domain::CdiResult;

pub const FEATURE_NAMES: [&str; 10] = [
    "cdi",
    "acrophaseHours",
    "resultantLengthR",
    "interdailyStability",
    "intradailyVariability",
    "bimodalityScore",
    "peakCount",
    "autocorrelationPeak",
    "detectedPeriodHours",
    "lowActivityNoiseRatio",
];

pub const FEATURE_DESCRIPTIONS: [(&str, &str); 10] = [
    ("cdi", "Circadian Duration Index (0–1, lower = stronger consolidation)"),
    ("acrophaseHours", "Circular mean activity time (hours, 0–24)"),
    (
        "resultantLengthR",
        "Circular resultant length R (0–1, higher = more concentrated phase)",
    ),
    (
        "interdailyStability",
        "Interdaily stability IS (multi-day only; null if < 2 days)",
    ),
    (
        "intradailyVariability",
        "Intradaily variability IV (higher = more fragmented)",
    ),
    (
        "bimodalityScore",
        "Circadian time-domain bimodality (0–1; two comparable bouts ≥ 6 h apart)",
    ),
    ("peakCount", "Number of distinct activity peaks in the circadian cycle"),
    (
        "autocorrelationPeak",
        "Peak ClockLab-compatible autocorrelation in the 20–28 h range",
    ),
    ("detectedPeriodHours", "Period (hours) at the autocorrelation peak"),
    (
        "lowActivityNoiseRatio",
        "Fraction of total activity removed by bottom 5% filtering",
    ),
];

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CircadianFeatures {
    pub cdi: Option<f64>,
    pub acrophase_hours: f64,
    pub circular_mean_hours: f64,
    pub resultant_length_r: f64,
    pub interdaily_stability: Option<f64>,
    pub intradaily_variability: f64,
    pub bimodality_score: f64,
    pub peak_count: f64,
    pub autocorrelation_peak: f64,
    pub detected_period_hours: f64,
    pub low_activity_noise_ratio: f64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FeatureMeta {
    pub n_days: u32,
    pub n_bins: usize,
    pub resolution_minutes: u32,
    pub period_hours: f64,
    pub total_activity: f64,
    pub consolidation: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtractedFeatures {
    pub schema_version: String,
    pub features: CircadianFeatures,
    pub vector: Vec<serde_json::Value>,
    pub meta: FeatureMeta,
    pub cdi_result: Option<CdiResult>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PerDayFeatures {
    pub day_index: usize,
    pub day_number: u32,
    #[serde(flatten)]
    pub extracted: ExtractedFeatures,
}
