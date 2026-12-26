// Purpose:         Extract schema v1 circadian features from activity and optional day series.
// Requirement IDs: REQ-GOLDEN
// Invariants:      Feature names and vector order stay locked to feature_schema.json.
// Failure Modes:   Missing CDI stays null in the export vector. Empty activity yields zeroed features.
//! Circadian feature extraction matching feature schema v1.0.

use crate::domain::{
    apply_bottom5_percent_filter, autocorrelation_peak, calculate_cdi, split_into_days, CdiOptions, CdiResult,
    FEATURE_SCHEMA_VERSION, STANDARD_PERIOD_HOURS,
};

use super::feature_schema::{CircadianFeatures, ExtractedFeatures, FeatureMeta, PerDayFeatures};
use super::stats::{mean, sum};

pub fn circular_mean_and_r(activity: &[f64], period_hours: f64) -> (f64, f64) {
    let total = sum(activity);
    if total <= 0.0 || activity.is_empty() {
        return (0.0, 0.0);
    }
    let n = activity.len() as f64;
    let mut c = 0.0;
    let mut s = 0.0;
    for (i, &a) in activity.iter().enumerate() {
        let theta = 2.0 * std::f64::consts::PI * i as f64 / n;
        c += a * theta.cos();
        s += a * theta.sin();
    }
    let r = (c * c + s * s).sqrt() / total;
    let mut angle = s.atan2(c);
    if angle < 0.0 {
        angle += 2.0 * std::f64::consts::PI;
    }
    let acrophase_hours = (angle / (2.0 * std::f64::consts::PI)) * period_hours;
    (acrophase_hours, r)
}

pub fn interdaily_stability(day_series: &[Vec<f64>]) -> Option<f64> {
    if day_series.len() < 2 {
        return None;
    }
    let p = day_series[0].len();
    if p == 0 {
        return None;
    }
    let flat: Vec<f64> = day_series.iter().flatten().copied().collect();
    let n = flat.len() as f64;
    let grand = mean(&flat);
    let denom: f64 = flat
        .iter()
        .map(|x| {
            let d = x - grand;
            d * d
        })
        .sum();
    if denom == 0.0 {
        return Some(1.0);
    }
    let mut num = 0.0;
    for h in 0..p {
        let hour_sum: f64 = day_series.iter().map(|d| d[h]).sum();
        let mh = hour_sum / day_series.len() as f64;
        let d = mh - grand;
        num += d * d;
    }
    Some((n * num) / (p as f64 * denom))
}

pub fn intradaily_variability(activity: &[f64]) -> f64 {
    let n = activity.len();
    if n < 2 {
        return 0.0;
    }
    let m = mean(activity);
    let denom: f64 = activity
        .iter()
        .map(|x| {
            let d = x - m;
            d * d
        })
        .sum();
    if denom == 0.0 {
        return 0.0;
    }
    let mut diff_sq = 0.0;
    for i in 0..n - 1 {
        let d = activity[i + 1] - activity[i];
        diff_sq += d * d;
    }
    (n as f64 * diff_sq) / ((n as f64 - 1.0) * denom)
}

fn smooth_circular(activity: &[f64]) -> Vec<f64> {
    let n = activity.len();
    activity
        .iter()
        .enumerate()
        .map(|(i, _)| {
            let prev = activity[(i + n - 1) % n];
            let next = activity[(i + 1) % n];
            (prev + activity[i] + next) / 3.0
        })
        .collect()
}

#[derive(Clone, Copy, Debug)]
pub struct Peak {
    pub index: usize,
    pub value: f64,
}

pub fn find_activity_peaks(activity: &[f64], min_prominence_fraction: f64) -> Vec<Peak> {
    let n = activity.len();
    if n < 3 {
        return Vec::new();
    }
    let smoothed = smooth_circular(activity);
    let max_val = smoothed.iter().copied().fold(f64::NEG_INFINITY, f64::max);
    if max_val <= 0.0 {
        return Vec::new();
    }
    let prominence = max_val * min_prominence_fraction;
    let mut peaks = Vec::new();
    for i in 0..n {
        let prev = smoothed[(i + n - 1) % n];
        let next = smoothed[(i + 1) % n];
        if smoothed[i] >= prominence && smoothed[i] >= next && smoothed[i] > prev {
            peaks.push(Peak {
                index: i,
                value: smoothed[i],
            });
        }
    }
    peaks
}

pub fn count_activity_peaks(activity: &[f64], min_prominence_fraction: f64) -> usize {
    find_activity_peaks(activity, min_prominence_fraction).len()
}

pub fn circadian_bimodality_score(activity: &[f64]) -> f64 {
    let mut peaks = find_activity_peaks(activity, 0.15);
    if peaks.len() < 2 {
        return 0.0;
    }
    peaks.sort_by(|a, b| b.value.partial_cmp(&a.value).unwrap_or(std::cmp::Ordering::Equal));
    let n = activity.len();
    let mut sep = (peaks[0].index as i32 - peaks[1].index as i32).unsigned_abs() as usize;
    sep = sep.min(n - sep);
    let sep_hours = (sep as f64 / n as f64) * 24.0;
    if sep_hours < 6.0 {
        return 0.0;
    }
    let height_ratio = if peaks[0].value > 0.0 {
        peaks[1].value / peaks[0].value
    } else {
        0.0
    };
    height_ratio * (sep_hours / 12.0).min(1.0)
}

pub fn low_activity_noise_ratio(activity: &[f64]) -> f64 {
    let total = sum(activity);
    if total <= 0.0 {
        return 0.0;
    }
    let filtered_total = apply_bottom5_percent_filter(activity).total;
    (total - filtered_total) / total
}

fn mean_profile(day_series: &[Vec<f64>]) -> Vec<f64> {
    crate::domain::average_across_days(day_series)
}

fn nullable_number(value: Option<f64>) -> serde_json::Value {
    match value {
        Some(v) if v.is_finite() => serde_json::json!(v),
        Some(_) | None => serde_json::Value::String(String::new()),
    }
}

#[derive(Clone, Debug)]
pub struct FeatureOptions {
    pub resolution: u32,
    pub n_days: u32,
    pub period_hours: f64,
    pub day_series: Option<Vec<Vec<f64>>>,
    pub cdi_result: Option<CdiResult>,
    pub strong_threshold: f64,
    pub moderate_threshold: f64,
    pub use_average_for_cdi: bool,
}

impl Default for FeatureOptions {
    fn default() -> Self {
        Self {
            resolution: 30,
            n_days: 1,
            period_hours: STANDARD_PERIOD_HOURS,
            day_series: None,
            cdi_result: None,
            strong_threshold: crate::domain::DEFAULT_STRONG_THRESHOLD,
            moderate_threshold: crate::domain::DEFAULT_MODERATE_THRESHOLD,
            use_average_for_cdi: true,
        }
    }
}

fn resolved_day_series(activity: &[f64], options: &FeatureOptions) -> Option<Vec<Vec<f64>>> {
    let mut day_series = options.day_series.clone();
    if day_series.is_none() && options.n_days > 1 && activity.len() % options.n_days as usize == 0 {
        day_series = split_into_days(activity, options.n_days).ok();
    }
    day_series
}

fn series_for_cdi(activity: &[f64], day_series: &Option<Vec<Vec<f64>>>, use_average: bool) -> Vec<f64> {
    if let Some(days) = day_series {
        if days.len() > 1 && use_average {
            return mean_profile(days);
        }
    }
    activity.to_vec()
}

fn cdi_for_features(options: &FeatureOptions, series: &[f64]) -> Option<CdiResult> {
    options.cdi_result.clone().or_else(|| {
        calculate_cdi(
            series,
            CdiOptions {
                resolution: options.resolution,
                period_hours: options.period_hours,
                strong_threshold: options.strong_threshold,
                moderate_threshold: options.moderate_threshold,
                apply_bottom5_filter: true,
            },
        )
    })
}

fn flattened_or_profile(n_days: u32, day_series: &Option<Vec<Vec<f64>>>, profile: &[f64]) -> Vec<f64> {
    if n_days > 1 {
        if let Some(days) = day_series {
            return days.iter().flatten().copied().collect();
        }
    }
    profile.to_vec()
}

fn feature_vector(features: &CircadianFeatures) -> Vec<serde_json::Value> {
    vec![
        nullable_number(features.cdi),
        nullable_number(Some(features.acrophase_hours)),
        nullable_number(Some(features.resultant_length_r)),
        nullable_number(features.interdaily_stability),
        nullable_number(Some(features.intradaily_variability)),
        nullable_number(Some(features.bimodality_score)),
        nullable_number(Some(features.peak_count)),
        nullable_number(Some(features.autocorrelation_peak)),
        nullable_number(Some(features.detected_period_hours)),
        nullable_number(Some(features.low_activity_noise_ratio)),
    ]
}

pub fn extract_features(activity: &[f64], options: FeatureOptions) -> ExtractedFeatures {
    let day_series = resolved_day_series(activity, &options);
    let series_for_cdi = series_for_cdi(activity, &day_series, options.use_average_for_cdi);
    let cdi_result = cdi_for_features(&options, &series_for_cdi);
    let profile = series_for_cdi.as_slice();
    let (acrophase, r) = circular_mean_and_r(profile, options.period_hours);
    let iv = intradaily_variability(&flattened_or_profile(options.n_days, &day_series, profile));
    let is = day_series.as_ref().and_then(|d| interdaily_stability(d));
    let auto_series = flattened_or_profile(options.n_days, &day_series, profile);
    let (period_hours, peak, _) = autocorrelation_peak(&auto_series, options.resolution, None, None);
    let features = CircadianFeatures {
        cdi: cdi_result.as_ref().map(|r| r.cdi),
        acrophase_hours: acrophase,
        circular_mean_hours: acrophase,
        resultant_length_r: r,
        interdaily_stability: is,
        intradaily_variability: iv,
        bimodality_score: circadian_bimodality_score(profile),
        peak_count: count_activity_peaks(profile, 0.15) as f64,
        autocorrelation_peak: peak,
        detected_period_hours: period_hours,
        low_activity_noise_ratio: low_activity_noise_ratio(profile),
    };
    ExtractedFeatures {
        schema_version: FEATURE_SCHEMA_VERSION.to_string(),
        features: features.clone(),
        vector: feature_vector(&features),
        meta: FeatureMeta {
            n_days: options.n_days,
            n_bins: profile.len(),
            resolution_minutes: options.resolution,
            period_hours: options.period_hours,
            total_activity: cdi_result
                .as_ref()
                .map(|r| r.total_activity)
                .unwrap_or_else(|| sum(profile)),
            consolidation: cdi_result.as_ref().map(|r| r.consolidation.as_str().to_string()),
        },
        cdi_result,
    }
}

pub fn extract_per_day_features(day_series: &[Vec<f64>], options: &FeatureOptions) -> Vec<PerDayFeatures> {
    day_series
        .iter()
        .enumerate()
        .map(|(index, day)| {
            let extracted = extract_features(
                day,
                FeatureOptions {
                    resolution: options.resolution,
                    n_days: 1,
                    period_hours: options.period_hours,
                    day_series: None,
                    cdi_result: None,
                    strong_threshold: options.strong_threshold,
                    moderate_threshold: options.moderate_threshold,
                    use_average_for_cdi: true,
                },
            );
            PerDayFeatures {
                day_index: index,
                day_number: (index + 1) as u32,
                extracted,
            }
        })
        .collect()
}
