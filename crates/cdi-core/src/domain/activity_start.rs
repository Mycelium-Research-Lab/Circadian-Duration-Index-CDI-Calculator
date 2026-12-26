// Purpose:         activity_start.rs for CDI Calculator V5.
// Requirement IDs: REQ-EXCEL, REQ-GOLDEN
// Invariants:      Keep v4 CDI math and glossary labels. No network at runtime.
// Failure Modes:   Invalid input fails closed or leaves prior state. Parsers do not panic.
// Bounded Context: Scoring
//! Consistent activity-onset detection (v3.3.0 helper).
//! Reference only — it does not change the circular CDI value.

pub fn find_consistent_activity_start(data: &[f64], threshold: f64) -> usize {
    if data.is_empty() {
        return 0;
    }

    let total_activity: f64 = data.iter().sum();
    let activity_threshold = total_activity * threshold;

    let mut best_transition_point = 0usize;
    let mut max_transition_score = 0.0;

    for i in 0..data.len() {
        let current_activity = data[i];
        let next_activity = data[(i + 1) % data.len()];
        if current_activity < total_activity * 0.05 && next_activity > total_activity * 0.1 {
            let transition_score = next_activity - current_activity;
            if transition_score > max_transition_score {
                max_transition_score = transition_score;
                best_transition_point = (i + 1) % data.len();
            }
        }
    }

    if max_transition_score > total_activity * 0.05 {
        return best_transition_point;
    }

    let mut cumulative_activity = 0.0;
    for (i, &value) in data.iter().enumerate() {
        cumulative_activity += value;
        if cumulative_activity >= activity_threshold {
            return i;
        }
    }

    0
}
