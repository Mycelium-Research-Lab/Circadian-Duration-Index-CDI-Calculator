// Purpose:         Classify ClockLab, two-column, wide, and long-form workbook headers.
// Requirement IDs: REQ-EXCEL, REQ-GOLDEN
// Invariants:      Header tokens stay case-insensitive. Unknown layouts are rejected.
// Failure Modes:   A missing or undocumented header returns an intake error. No sheet is scored.
//! Exact trimmed, case-insensitive Excel header matching.

pub fn normalize_header(value: &str) -> String {
    value.trim().to_ascii_lowercase()
}

pub fn header_index(headers: &[String], name: &str) -> Option<usize> {
    let want = normalize_header(name);
    headers.iter().position(|h| normalize_header(h) == want)
}

pub fn has_headers(headers: &[String], names: &[&str]) -> bool {
    names.iter().all(|name| header_index(headers, name).is_some())
}

pub fn is_clocklab(headers: &[String]) -> bool {
    has_headers(headers, &["day 1", "day 2", "day 3"])
}

pub fn is_two_column(headers: &[String]) -> bool {
    has_headers(headers, &["time", "activity"])
}

pub fn is_cohort_long(headers: &[String]) -> bool {
    has_headers(headers, &["subject_id", "time", "activity"])
}

pub fn is_wide_day(headers: &[String]) -> bool {
    has_headers(headers, &["subject_id", "day 1", "day 2", "day 3"])
}

pub fn is_wide_subject(headers: &[String]) -> bool {
    if headers.is_empty() || normalize_header(&headers[0]) != "time" {
        return false;
    }
    let others: Vec<&String> = headers.iter().skip(1).filter(|h| !h.trim().is_empty()).collect();
    others.len() >= 2
        && others
            .iter()
            .all(|h| normalize_header(h) != "activity" && normalize_header(h) != "subject_id")
}
