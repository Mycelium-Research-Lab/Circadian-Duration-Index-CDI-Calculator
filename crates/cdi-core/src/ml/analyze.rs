// Purpose:         Run artifact, feature, clustering, longitudinal, and pattern analysis.
// Requirement IDs: REQ-GOLDEN
// Invariants:      Artifact cleaning is opt-in. Seed 42 stays the default.
// Failure Modes:   Day-split failures return DomainError. Classic CDI stays unchanged when detection is off.
//! Orchestrates offline ML analysis for a parsed activity recording.

use serde::{Deserialize, Serialize};

use crate::domain::{average_across_days, calculate_cdi, split_into_days, CdiOptions, CdiResult};

use super::artifact::{detect_artifacts, exclude_artifact_bins, ArtifactReport};
use super::clustering::{suggest_adaptive_thresholds, ThresholdSuggestion};
use super::features::{
    build_feature_export, extract_features, extract_per_day_features, ExtractedFeatures, FeatureExport, FeatureOptions,
    PerDayFeatures,
};
use super::longitudinal::{track_longitudinal, LongitudinalReport};
use super::pattern::{characterize_with_optional_supervised, PatternBundle};
use super::prng::DEFAULT_ML_SEED;
use super::supervised::SupervisedModel;

#[derive(Clone, Debug)]
pub struct MlAnalysisInput {
    pub activity: Vec<f64>,
    pub resolution: u32,
    pub n_days: u32,
    pub period_hours: f64,
    pub strong_threshold: f64,
    pub moderate_threshold: f64,
    pub excluded_bins: Vec<usize>,
    pub artifact_detection_enabled: bool,
    pub supervised_model: Option<SupervisedModel>,
    pub seed: u32,
}

impl Default for MlAnalysisInput {
    fn default() -> Self {
        Self {
            activity: Vec::new(),
            resolution: 30,
            n_days: 1,
            period_hours: 24.0,
            strong_threshold: crate::domain::DEFAULT_STRONG_THRESHOLD,
            moderate_threshold: crate::domain::DEFAULT_MODERATE_THRESHOLD,
            excluded_bins: Vec::new(),
            artifact_detection_enabled: false,
            supervised_model: None,
            seed: DEFAULT_ML_SEED,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MlAnalysis {
    pub artifacts: ArtifactReport,
    pub excluded_bins: Vec<usize>,
    pub raw_cdi: Option<CdiResult>,
    pub cleaned_cdi: Option<CdiResult>,
    pub cdi_delta: Option<f64>,
    pub features: ExtractedFeatures,
    pub per_day: Vec<PerDayFeatures>,
    pub clustering: ThresholdSuggestion,
    pub longitudinal: LongitudinalReport,
    pub pattern: PatternBundle,
    pub export_payload: FeatureExport,
}

fn effective_days(input: &MlAnalysisInput) -> u32 {
    if input.n_days > 1 && input.activity.len() % input.n_days as usize == 0 {
        input.n_days
    } else {
        1
    }
}

fn series_by_day(activity: &[f64], days: u32) -> Result<Vec<Vec<f64>>, crate::domain::DomainError> {
    if days > 1 {
        split_into_days(activity, days)
    } else {
        Ok(vec![activity.to_vec()])
    }
}

fn exclusion_list(input: &MlAnalysisInput, artifacts: &ArtifactReport) -> Vec<usize> {
    if !input.artifact_detection_enabled {
        return Vec::new();
    }
    if !input.excluded_bins.is_empty() {
        return input.excluded_bins.clone();
    }
    artifacts
        .flags
        .iter()
        .enumerate()
        .filter_map(|(i, flag)| if *flag { Some(i) } else { None })
        .collect()
}

fn cdi_options(input: &MlAnalysisInput) -> CdiOptions {
    CdiOptions {
        resolution: input.resolution,
        period_hours: input.period_hours,
        strong_threshold: input.strong_threshold,
        moderate_threshold: input.moderate_threshold,
        apply_bottom5_filter: true,
    }
}

fn profile_cdi(activity: &[f64], days: &[Vec<f64>], n_days: u32, options: CdiOptions) -> Option<CdiResult> {
    let profile = if n_days > 1 {
        average_across_days(days)
    } else {
        activity.to_vec()
    };
    calculate_cdi(&profile, options)
}

fn feature_options(
    input: &MlAnalysisInput,
    days: u32,
    day_series: &[Vec<f64>],
    raw_cdi: Option<CdiResult>,
    cleaned_cdi: Option<CdiResult>,
) -> FeatureOptions {
    FeatureOptions {
        resolution: input.resolution,
        n_days: days,
        period_hours: input.period_hours,
        day_series: Some(day_series.to_vec()),
        cdi_result: if input.artifact_detection_enabled {
            cleaned_cdi
        } else {
            raw_cdi
        },
        strong_threshold: input.strong_threshold,
        moderate_threshold: input.moderate_threshold,
        use_average_for_cdi: true,
    }
}

pub fn run_ml_analysis(input: MlAnalysisInput) -> Result<MlAnalysis, crate::domain::DomainError> {
    let days = effective_days(&input);
    let day_series = series_by_day(&input.activity, days)?;
    let artifacts = detect_artifacts(&input.activity, input.resolution, Some(input.seed));
    let effective_exclude = exclusion_list(&input, &artifacts);
    let cleaned_activity = if effective_exclude.is_empty() {
        input.activity.clone()
    } else {
        exclude_artifact_bins(&input.activity, &effective_exclude)
    };
    let options = cdi_options(&input);
    let raw_cdi = profile_cdi(&input.activity, &day_series, days, options);
    let cleaned_days = series_by_day(&cleaned_activity, days)?;
    let cleaned_cdi = profile_cdi(&cleaned_activity, &cleaned_days, days, options);
    let series_for_features = if input.artifact_detection_enabled {
        cleaned_activity.as_slice()
    } else {
        input.activity.as_slice()
    };
    let days_for_features = if input.artifact_detection_enabled {
        cleaned_days.as_slice()
    } else {
        day_series.as_slice()
    };
    let feat_opts = feature_options(&input, days, days_for_features, raw_cdi.clone(), cleaned_cdi.clone());
    let aggregate = extract_features(series_for_features, feat_opts.clone());
    let per_day = extract_per_day_features(days_for_features, &feat_opts);
    let mut excluded = effective_exclude;
    excluded.sort_unstable();
    let cdi_delta = match (&raw_cdi, &cleaned_cdi) {
        (Some(r), Some(c)) => Some(c.cdi - r.cdi),
        _ => None,
    };
    Ok(MlAnalysis {
        artifacts,
        excluded_bins: excluded.clone(),
        raw_cdi,
        cleaned_cdi,
        cdi_delta,
        features: aggregate.clone(),
        per_day: per_day.clone(),
        clustering: suggest_adaptive_thresholds(&per_day, Some(input.seed)),
        longitudinal: track_longitudinal(&per_day),
        pattern: characterize_with_optional_supervised(&aggregate.features, input.supervised_model.as_ref()),
        export_payload: build_feature_export(
            Some(&aggregate),
            &per_day,
            serde_json::json!({
                "resolutionMinutes": input.resolution,
                "nDays": days,
                "periodHours": input.period_hours,
                "artifactDetectionEnabled": input.artifact_detection_enabled,
                "excludedBinCount": excluded.len(),
            }),
        ),
    })
}
