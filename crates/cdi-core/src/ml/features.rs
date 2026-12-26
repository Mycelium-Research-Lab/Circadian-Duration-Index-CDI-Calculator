// Purpose:         Re-export feature types and build CSV or JSON feature exports.
// Requirement IDs: REQ-GOLDEN
// Invariants:      Export rows keep schema v1 column order.
// Failure Modes:   A missing aggregate still emits per-day rows. No network is used.
// Bounded Context: ML
//! Public ML feature façade. Schema lives in `feature_schema`, extraction in `feature_extract`.

use serde::{Deserialize, Serialize};

use crate::domain::FEATURE_SCHEMA_VERSION;

pub use super::feature_extract::{
    circadian_bimodality_score, circular_mean_and_r, count_activity_peaks, extract_features, extract_per_day_features,
    interdaily_stability, intradaily_variability, low_activity_noise_ratio, FeatureOptions,
};
pub use super::feature_schema::{
    CircadianFeatures, ExtractedFeatures, FeatureMeta, PerDayFeatures, FEATURE_DESCRIPTIONS, FEATURE_NAMES,
};

pub fn features_to_row(extracted: &ExtractedFeatures) -> serde_json::Map<String, serde_json::Value> {
    let f = &extracted.features;
    let mut row = serde_json::Map::new();
    let pairs: [(&str, Option<f64>); 10] = [
        ("cdi", f.cdi),
        ("acrophaseHours", Some(f.acrophase_hours)),
        ("resultantLengthR", Some(f.resultant_length_r)),
        ("interdailyStability", f.interdaily_stability),
        ("intradailyVariability", Some(f.intradaily_variability)),
        ("bimodalityScore", Some(f.bimodality_score)),
        ("peakCount", Some(f.peak_count)),
        ("autocorrelationPeak", Some(f.autocorrelation_peak)),
        ("detectedPeriodHours", Some(f.detected_period_hours)),
        ("lowActivityNoiseRatio", Some(f.low_activity_noise_ratio)),
    ];
    for (name, value) in pairs {
        row.insert(
            name.to_string(),
            match value {
                Some(v) => serde_json::json!(v),
                None => serde_json::Value::String(String::new()),
            },
        );
    }
    row
}

pub fn rows_to_csv(rows: &[serde_json::Map<String, serde_json::Value>]) -> String {
    if rows.is_empty() {
        return String::new();
    }
    let columns: Vec<String> = rows[0].keys().cloned().collect();
    let mut lines = vec![columns.join(",")];
    for row in rows {
        let line = columns
            .iter()
            .map(|col| {
                let v = row.get(col).cloned().unwrap_or(serde_json::Value::Null);
                match v {
                    serde_json::Value::Null => String::new(),
                    serde_json::Value::String(s) => {
                        if s.contains(['"', ',', '\n']) {
                            format!("\"{}\"", s.replace('"', "\"\""))
                        } else {
                            s
                        }
                    }
                    other => {
                        let s = match other {
                            serde_json::Value::Number(n) => n.to_string(),
                            serde_json::Value::Bool(b) => b.to_string(),
                            rest => rest.to_string(),
                        };
                        if s.contains(['"', ',', '\n']) {
                            format!("\"{}\"", s.replace('"', "\"\""))
                        } else {
                            s
                        }
                    }
                }
            })
            .collect::<Vec<_>>()
            .join(",");
        lines.push(line);
    }
    lines.join("\n")
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FeatureExport {
    pub schema_version: String,
    pub feature_names: Vec<String>,
    pub feature_descriptions: serde_json::Value,
    pub meta: serde_json::Value,
    pub rows: Vec<serde_json::Map<String, serde_json::Value>>,
    pub csv: String,
}

pub fn build_feature_export(
    aggregate: Option<&ExtractedFeatures>,
    per_day: &[PerDayFeatures],
    meta: serde_json::Value,
) -> FeatureExport {
    let mut rows = Vec::new();
    if let Some(agg) = aggregate {
        let mut row = features_to_row(agg);
        row.insert("record".into(), serde_json::json!("aggregate"));
        row.insert("day".into(), serde_json::json!(""));
        row.insert("label".into(), serde_json::json!(""));
        rows.push(row);
    }
    for day in per_day {
        let mut row = features_to_row(&day.extracted);
        row.insert("record".into(), serde_json::json!("day"));
        row.insert("day".into(), serde_json::json!(day.day_number));
        row.insert("label".into(), serde_json::json!(""));
        rows.push(row);
    }
    let descriptions: serde_json::Map<String, serde_json::Value> = FEATURE_DESCRIPTIONS
        .iter()
        .map(|(k, v)| ((*k).to_string(), serde_json::json!(v)))
        .collect();
    let csv = rows_to_csv(&rows);
    FeatureExport {
        schema_version: FEATURE_SCHEMA_VERSION.to_string(),
        feature_names: FEATURE_NAMES.iter().map(|s| (*s).to_string()).collect(),
        feature_descriptions: serde_json::Value::Object(descriptions),
        meta,
        rows,
        csv,
    }
}
