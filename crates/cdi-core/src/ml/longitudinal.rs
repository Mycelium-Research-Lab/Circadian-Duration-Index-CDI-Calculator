// Purpose:         Track daily CDI slope, CUSUM change points, and recovery or disruption.
// Requirement IDs: REQ-GOLDEN
// Invariants:      Tracking requires at least 3 days. Interpretation strings stay locked.
// Failure Modes:   Short recordings return a notice and no slope.
//! Longitudinal recovery / disruption tracking (per-day CDI + OLS + CUSUM).

use serde::{Deserialize, Serialize};

use super::features::PerDayFeatures;
use super::stats::{circular_hour_difference, linear_regression, mean, std};

pub const MIN_LONGITUDINAL_DAYS: usize = 3;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChangePoint {
    pub index: usize,
    pub day_number: u32,
    pub direction: String,
    pub sh: f64,
    pub sl: f64,
    pub alarm_index: usize,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CusumResult {
    pub mu: f64,
    pub sigma: f64,
    pub k: f64,
    pub h: f64,
    pub sh: Vec<f64>,
    pub sl: Vec<f64>,
    pub change_points: Vec<ChangePoint>,
}

struct CusumState {
    sh: Vec<f64>,
    sl: Vec<f64>,
    change_points: Vec<ChangePoint>,
    last_zero_h: i32,
    last_zero_l: i32,
    alarm_h: bool,
    alarm_l: bool,
}

fn record_cusum_alarm(state: &mut CusumState, sigma: f64, h: f64, t: usize, direction: &str) {
    let score = if direction == "increase" {
        state.sh[t]
    } else {
        state.sl[t]
    };
    let alarm = if direction == "increase" {
        &mut state.alarm_h
    } else {
        &mut state.alarm_l
    };
    if sigma > 0.0 && score >= h && !*alarm {
        *alarm = true;
        let last_zero = if direction == "increase" {
            state.last_zero_h
        } else {
            state.last_zero_l
        };
        let n = state.sh.len();
        let index = ((last_zero + 1).clamp(0, n as i32 - 1)) as usize;
        state.change_points.push(ChangePoint {
            index,
            day_number: (index + 1) as u32,
            direction: direction.into(),
            sh: state.sh[t],
            sl: state.sl[t],
            alarm_index: t,
        });
    }
}

fn step_cusum(series: &[f64], t: usize, mu: f64, k: f64, sigma: f64, h: f64, state: &mut CusumState) {
    let prev_h = if t == 0 { 0.0 } else { state.sh[t - 1] };
    let prev_l = if t == 0 { 0.0 } else { state.sl[t - 1] };
    state.sh[t] = (prev_h + series[t] - mu - k).max(0.0);
    state.sl[t] = (prev_l + mu - k - series[t]).max(0.0);
    if state.sh[t] == 0.0 {
        state.last_zero_h = t as i32;
        state.alarm_h = false;
    }
    if state.sl[t] == 0.0 {
        state.last_zero_l = t as i32;
        state.alarm_l = false;
    }
    record_cusum_alarm(state, sigma, h, t, "increase");
    record_cusum_alarm(state, sigma, h, t, "decrease");
}

pub fn cusum_change_points(series: &[f64]) -> CusumResult {
    let n = series.len();
    let warmup = 2.max(5.min(n / 2));
    let mu = mean(&series[..warmup.min(n)]);
    let sigma = std(series, 1);
    let k = 0.25 * sigma;
    let h = if sigma > 0.0 { 2.0 * sigma } else { f64::INFINITY };
    let mut state = CusumState {
        sh: vec![0.0; n],
        sl: vec![0.0; n],
        change_points: Vec::new(),
        last_zero_h: -1,
        last_zero_l: -1,
        alarm_h: false,
        alarm_l: false,
    };

    for t in 0..n {
        step_cusum(series, t, mu, k, sigma, h, &mut state);
    }

    CusumResult {
        mu,
        sigma,
        k,
        h,
        sh: state.sh,
        sl: state.sl,
        change_points: state.change_points,
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyPoint {
    pub day_number: u32,
    pub day_index: usize,
    pub cdi: Option<f64>,
    pub acrophase_hours: f64,
    pub phase_shift_hours: f64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Onset {
    #[serde(rename = "type")]
    pub kind: String,
    pub at_day: u32,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LongitudinalReport {
    pub ok: bool,
    pub sample_size: usize,
    pub min_required: usize,
    pub notice: Option<String>,
    pub daily: Vec<DailyPoint>,
    pub slope: Option<f64>,
    pub intercept: Option<f64>,
    pub r2: Option<f64>,
    pub cusum: Option<CusumResult>,
    pub trend: Option<String>,
    pub onset: Option<Onset>,
    pub interpretation: Option<String>,
}

fn interpret_trend(slope: f64, change_points: &[ChangePoint], daily_cdi: &[f64]) -> (String, Option<Onset>) {
    const SLOPE_EPS: f64 = 0.015;
    let trend = if slope <= -SLOPE_EPS {
        "recovery"
    } else if slope >= SLOPE_EPS {
        "disruption"
    } else {
        "stability"
    };

    let onset = change_points.first().map(|first| {
        let after = &daily_cdi[first.index..];
        if after.len() >= 2 {
            let x: Vec<f64> = (0..after.len()).map(|i| i as f64).collect();
            let (after_slope, _, _) = linear_regression(&x, after);
            if first.direction == "increase" || after_slope > 0.0 {
                Onset {
                    kind: "disruption-or-relapse".into(),
                    at_day: first.day_number,
                }
            } else {
                Onset {
                    kind: "recovery-onset".into(),
                    at_day: first.day_number,
                }
            }
        } else {
            Onset {
                kind: if first.direction == "increase" {
                    "disruption-or-relapse".into()
                } else {
                    "recovery-onset".into()
                },
                at_day: first.day_number,
            }
        }
    });

    (trend.to_string(), onset)
}

fn longitudinal_short(n: usize) -> LongitudinalReport {
    LongitudinalReport {
        ok: false,
        sample_size: n,
        min_required: MIN_LONGITUDINAL_DAYS,
        notice: Some(format!(
            "Longitudinal tracking requires at least {MIN_LONGITUDINAL_DAYS} days (currently {n})."
        )),
        daily: Vec::new(),
        slope: None,
        intercept: None,
        r2: None,
        cusum: None,
        trend: None,
        onset: None,
        interpretation: None,
    }
}

fn daily_points(per_day: &[PerDayFeatures]) -> Vec<DailyPoint> {
    per_day
        .iter()
        .enumerate()
        .map(|(i, row)| {
            let cdi = row.extracted.features.cdi;
            let acrophase_hours = row.extracted.features.acrophase_hours;
            let prev = if i > 0 {
                per_day[i - 1].extracted.features.acrophase_hours
            } else {
                acrophase_hours
            };
            DailyPoint {
                day_number: row.day_number,
                day_index: i,
                cdi,
                acrophase_hours,
                phase_shift_hours: if i == 0 {
                    0.0
                } else {
                    circular_hour_difference(acrophase_hours, prev)
                },
            }
        })
        .collect()
}

pub fn track_longitudinal(per_day: &[PerDayFeatures]) -> LongitudinalReport {
    let n = per_day.len();
    if n < MIN_LONGITUDINAL_DAYS {
        return longitudinal_short(n);
    }
    let daily = daily_points(per_day);
    let xs: Vec<f64> = daily.iter().enumerate().map(|(i, _)| i as f64).collect();
    let cdis: Vec<f64> = daily.iter().map(|d| d.cdi.unwrap_or(0.0)).collect();
    let (slope, intercept, r2) = linear_regression(&xs, &cdis);
    let cusum = cusum_change_points(&cdis);
    let (trend, onset) = interpret_trend(slope, &cusum.change_points, &cdis);
    let interpretation = match trend.as_str() {
        "recovery" => "Daily CDI is decreasing — consolidation appears to be recovering.",
        "disruption" => "Daily CDI is increasing — consolidation appears to be weakening (disruption).",
        _ => "Daily CDI is relatively stable across the recording.",
    };
    LongitudinalReport {
        ok: true,
        sample_size: n,
        min_required: MIN_LONGITUDINAL_DAYS,
        notice: None,
        daily,
        slope: Some(slope),
        intercept: Some(intercept),
        r2: Some(r2),
        cusum: Some(cusum),
        trend: Some(trend),
        onset,
        interpretation: Some(interpretation.into()),
    }
}
