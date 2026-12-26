// Purpose:         Assign unsupervised pattern labels from CDI and rhythm features.
// Requirement IDs: REQ-GOLDEN
// Invariants:      Golden rationale strings stay exact, including locked dash and delta characters.
// Failure Modes:   Missing CDI is treated as 1.0. Supervised errors fall back to the unsupervised label.
//! Transparent unsupervised pattern characterization.

use serde::{Deserialize, Serialize};

use super::features::CircadianFeatures;
use super::stats::clamp;
use super::supervised::{infer_supervised, SupervisedInference, SupervisedModel};

const BIMODAL_SCORE_CUTOFF: f64 = 0.4;

pub const PATTERN_LABELS: [&str; 6] = [
    "Consolidated Nocturnal",
    "Consolidated Diurnal",
    "Bimodal",
    "Phase-Shifted",
    "Fragmented",
    "Arrhythmic",
];

pub const UNSUPERVISED_DISCLAIMER: &str = "Algorithmic / unsupervised characterization based on CDI and rhythm features. Not a clinical diagnosis and not validated against labeled cohorts unless a supervised model is loaded.";

fn hour_in_night(h: f64) -> bool {
    !(6.0..18.0).contains(&h)
}

fn in_nocturnal_core(h: f64) -> bool {
    !(3.0..21.0).contains(&h)
}

fn in_diurnal_core(h: f64) -> bool {
    (9.0..15.0).contains(&h)
}

fn clamp01(v: f64) -> f64 {
    clamp(v, 0.0, 1.0)
}

fn distance_confidence(value: f64, threshold: f64, margin: f64) -> f64 {
    clamp01(0.5 + (value - threshold) / (2.0 * margin))
}

fn js_mod_positive(h: f64, n: f64) -> f64 {
    ((h % n) + n) % n
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FeatureRole {
    pub name: String,
    pub value: f64,
    pub role: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PatternCharacterization {
    pub label: String,
    pub confidence: f64,
    pub source: String,
    pub disclaimer: String,
    pub rationale: Vec<String>,
    pub feature_breakdown: Vec<FeatureRole>,
}

struct PatternInputs {
    cdi: f64,
    r: f64,
    iv: f64,
    bc: f64,
    peaks: f64,
    acro: f64,
    period: f64,
    period_offset: f64,
}

fn pattern_inputs(features: &CircadianFeatures) -> PatternInputs {
    let period = features.detected_period_hours;
    PatternInputs {
        cdi: features.cdi.unwrap_or(1.0),
        r: features.resultant_length_r,
        iv: features.intradaily_variability,
        bc: features.bimodality_score,
        peaks: features.peak_count,
        acro: js_mod_positive(features.acrophase_hours, 24.0),
        period,
        period_offset: (period - 24.0).abs(),
    }
}

fn classify_early(p: &PatternInputs) -> Option<(String, f64, String)> {
    if p.cdi >= 0.67 && p.r < 0.35 {
        return Some((
            "Arrhythmic".into(),
            clamp01(0.55 + (p.cdi - 0.67) + (0.35 - p.r)),
            format!(
                "CDI {:.3} ≥ 0.67 (weak consolidation) and resultant length R {:.3} < 0.35 (diffuse phase).",
                p.cdi, p.r
            ),
        ));
    }
    if p.bc >= BIMODAL_SCORE_CUTOFF && p.peaks >= 2.0 && p.cdi < 0.85 {
        return Some((
            "Bimodal".into(),
            clamp01(0.55 + (p.bc - BIMODAL_SCORE_CUTOFF) + 0.1 * (p.peaks - 1.0).min(2.0)),
            format!(
                "Time-domain bimodality {:.3} ≥ {BIMODAL_SCORE_CUTOFF} with {} distinct activity bouts separated around the circadian cycle.",
                p.bc, p.peaks
            ),
        ));
    }
    if p.iv >= 1.2 && p.cdi > 0.45 {
        return Some((
            "Fragmented".into(),
            clamp01(0.5 + (p.iv - 1.2) / 2.0 + (p.cdi - 0.45)),
            format!(
                "Intradaily variability IV {:.3} ≥ 1.2 with CDI {:.3} > 0.45, indicating fragmented activity.",
                p.iv, p.cdi
            ),
        ));
    }
    None
}

fn classify_core(p: &PatternInputs) -> Option<(String, f64, String)> {
    if p.cdi <= 0.45 && p.r >= 0.4 && in_nocturnal_core(p.acro) {
        return Some((
            "Consolidated Nocturnal".into(),
            clamp01(0.55 + (0.45 - p.cdi) + (p.r - 0.4)),
            format!(
                "Strong consolidation (CDI {:.3} ≤ 0.45), concentrated phase (R {:.3}), acrophase {:.2} h in the nocturnal core (21:00–03:00).",
                p.cdi, p.r, p.acro
            ),
        ));
    }
    if p.cdi <= 0.45 && p.r >= 0.4 && in_diurnal_core(p.acro) {
        return Some((
            "Consolidated Diurnal".into(),
            clamp01(0.55 + (0.45 - p.cdi) + (p.r - 0.4)),
            format!(
                "Strong consolidation (CDI {:.3} ≤ 0.45), concentrated phase (R {:.3}), acrophase {:.2} h in the diurnal core (09:00–15:00).",
                p.cdi, p.r, p.acro
            ),
        ));
    }
    None
}

fn classify_shift(p: &PatternInputs) -> Option<(String, f64, String)> {
    if p.r >= 0.35 && (p.period_offset >= 1.0 || (!in_nocturnal_core(p.acro) && !in_diurnal_core(p.acro))) {
        let extra = if p.period_offset >= 1.0 {
            format!(
                " and detected period {:.1} h (Δ{:.1} h from 24 h).",
                p.period, p.period_offset
            )
        } else {
            ".".into()
        };
        return Some((
            "Phase-Shifted".into(),
            clamp01(0.5 + (p.period_offset / 4.0).min(0.3) + (p.r - 0.35)),
            format!(
                "Rhythmic activity (R {:.3}) with acrophase {:.2} h outside nocturnal/diurnal cores{extra}",
                p.r, p.acro
            ),
        ));
    }
    None
}

fn classify_fallback(p: &PatternInputs) -> (String, f64, String) {
    if p.cdi <= 0.45 && p.r >= 0.4 && hour_in_night(p.acro) {
        return (
            "Consolidated Nocturnal".into(),
            0.55,
            format!(
                "CDI {:.3} and R {:.3} indicate consolidation; acrophase {:.2} h falls in the night window.",
                p.cdi, p.r, p.acro
            ),
        );
    }
    if p.cdi <= 0.45 && p.r >= 0.4 {
        return (
            "Consolidated Diurnal".into(),
            0.55,
            format!(
                "CDI {:.3} and R {:.3} indicate consolidation; acrophase {:.2} h falls in the day window.",
                p.cdi, p.r, p.acro
            ),
        );
    }
    if p.cdi >= 0.67 {
        return (
            "Arrhythmic".into(),
            distance_confidence(p.cdi, 0.67, 0.15),
            format!("CDI {:.3} ≥ 0.67 (weak / absent consolidation).", p.cdi),
        );
    }
    (
        "Fragmented".into(),
        0.5,
        format!(
            "No stronger rule fired (CDI {:.3}, R {:.3}, IV {:.3}). Defaulting to fragmented.",
            p.cdi, p.r, p.iv
        ),
    )
}

fn feature_breakdown(p: &PatternInputs) -> Vec<FeatureRole> {
    vec![
        FeatureRole {
            name: "CDI".into(),
            value: p.cdi,
            role: "consolidation (lower is stronger)".into(),
        },
        FeatureRole {
            name: "Resultant length R".into(),
            value: p.r,
            role: "phase concentration (0–1)".into(),
        },
        FeatureRole {
            name: "Intradaily variability IV".into(),
            value: p.iv,
            role: "fragmentation".into(),
        },
        FeatureRole {
            name: "Bimodality score".into(),
            value: p.bc,
            role: "two-bout evidence (time domain)".into(),
        },
        FeatureRole {
            name: "Peak count".into(),
            value: p.peaks,
            role: "distinct activity bouts".into(),
        },
        FeatureRole {
            name: "Acrophase (h)".into(),
            value: p.acro,
            role: "circular mean time".into(),
        },
        FeatureRole {
            name: "Detected period (h)".into(),
            value: p.period,
            role: "autocorrelation peak".into(),
        },
    ]
}

pub fn characterize_pattern(features: &CircadianFeatures) -> PatternCharacterization {
    let inputs = pattern_inputs(features);
    let (label, confidence, rationale_line) = classify_early(&inputs)
        .or_else(|| classify_core(&inputs))
        .or_else(|| classify_shift(&inputs))
        .unwrap_or_else(|| classify_fallback(&inputs));
    PatternCharacterization {
        label,
        confidence,
        source: "unsupervised-rules".into(),
        disclaimer: UNSUPERVISED_DISCLAIMER.into(),
        rationale: vec![rationale_line],
        feature_breakdown: feature_breakdown(&inputs),
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PatternBundle {
    pub unsupervised: PatternCharacterization,
    pub supervised: Option<serde_json::Value>,
    pub primary: serde_json::Value,
}

pub fn characterize_with_optional_supervised(
    features: &CircadianFeatures,
    supervised_model: Option<&SupervisedModel>,
) -> PatternBundle {
    let unsupervised = characterize_pattern(features);
    if let Some(model) = supervised_model {
        match infer_supervised(model, features) {
            Ok(supervised) => {
                let primary = serde_json::to_value(&supervised).unwrap_or(serde_json::Value::Null);
                PatternBundle {
                    unsupervised,
                    supervised: serde_json::to_value(&supervised).ok(),
                    primary,
                }
            }
            Err(error) => PatternBundle {
                unsupervised: unsupervised.clone(),
                supervised: Some(serde_json::json!({ "error": error.to_string() })),
                primary: serde_json::to_value(&unsupervised).unwrap_or(serde_json::Value::Null),
            },
        }
    } else {
        let primary = serde_json::to_value(&unsupervised).unwrap_or(serde_json::Value::Null);
        PatternBundle {
            unsupervised,
            supervised: None,
            primary,
        }
    }
}

impl From<SupervisedInference> for PatternCharacterization {
    fn from(value: SupervisedInference) -> Self {
        Self {
            label: value.label,
            confidence: value.confidence,
            source: value.source,
            disclaimer: value.disclaimer,
            rationale: Vec::new(),
            feature_breakdown: Vec::new(),
        }
    }
}
