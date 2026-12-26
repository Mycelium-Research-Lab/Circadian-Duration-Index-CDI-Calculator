// Purpose:         Turn worksheet rows into finite activity series and subject groups.
// Requirement IDs: REQ-EXCEL, REQ-GOLDEN
// Invariants:      Numeric cells stay finite. Subject ids stay trimmed strings.
// Failure Modes:   Empty or non-numeric rows are rejected or skipped by the caller.
//! Shared series builders that reuse the v4 two-column averaging rules.

pub fn parse_number(cell: &str) -> Option<f64> {
    let t = cell.trim();
    if t.is_empty() {
        return None;
    }
    t.parse::<f64>().ok().filter(|v| v.is_finite())
}

pub fn two_column_series(rows: &[(String, String)]) -> Vec<f64> {
    let mut time_bin_map: Vec<(String, Vec<f64>)> = Vec::new();
    for (time, activity) in rows {
        if time.trim().is_empty() {
            continue;
        }
        let Some(value) = parse_number(activity) else {
            continue;
        };
        if let Some((_, bucket)) = time_bin_map.iter_mut().find(|(k, _)| k == time) {
            bucket.push(value);
        } else {
            time_bin_map.push((time.clone(), vec![value]));
        }
    }
    time_bin_map
        .into_iter()
        .map(|(_, activities)| activities.iter().sum::<f64>() / activities.len() as f64)
        .collect()
}

pub fn clocklab_series(rows: &[Vec<String>], day1: usize, day2: usize, day3: usize) -> Vec<f64> {
    let mut d1 = Vec::new();
    let mut d2 = Vec::new();
    let mut d3 = Vec::new();
    for row in rows {
        let a = row.get(day1).map(String::as_str).unwrap_or("");
        let b = row.get(day2).map(String::as_str).unwrap_or("");
        let c = row.get(day3).map(String::as_str).unwrap_or("");
        if a.trim().is_empty() || b.trim().is_empty() || c.trim().is_empty() {
            continue;
        }
        let (Some(v1), Some(v2), Some(v3)) = (parse_number(a), parse_number(b), parse_number(c)) else {
            continue;
        };
        d1.push(v1);
        d2.push(v2);
        d3.push(v3);
    }
    d1.extend(d2);
    d1.extend(d3);
    d1
}

pub fn cell(row: &[String], index: usize) -> &str {
    row.get(index).map(String::as_str).unwrap_or("")
}
