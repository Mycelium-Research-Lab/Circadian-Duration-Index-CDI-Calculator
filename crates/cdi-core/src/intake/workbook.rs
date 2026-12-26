// Purpose:         Parse xlsx and xls workbooks into single-subject or cohort activity.
// Requirement IDs: REQ-EXCEL, REQ-GOLDEN
// Invariants:      Documented layouts only. Sheet and row counts stay bounded.
// Failure Modes:   Truncated or unknown workbooks return an intake error.
// Bounded Context: Intake
//! Excel workbook parser for single-recording and cohort layouts.

use std::io::Cursor;

use calamine::{open_workbook_auto_from_rs, Data, Reader};
use serde::{Deserialize, Serialize};

use crate::domain::DomainError;

use super::headers::{header_index, is_clocklab, is_cohort_long, is_two_column, is_wide_day, is_wide_subject};
use super::series::{cell, clocklab_series, two_column_series};

const LAYOUT_DOC: &str = "Documented layouts: single-recording ClockLab day 1/day 2/day 3 or time+activity; cohort-sheets; cohort-id-long subject_id,time,activity; cohort-id-wide subject columns or subject_id,day 1,day 2,day 3.";

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CohortSubject {
    pub subject_id: String,
    pub activity: Vec<f64>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkipRecord {
    pub subject_id: String,
    pub reason: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkbookParse {
    pub layout: String,
    pub subjects: Vec<CohortSubject>,
    pub skipped: Vec<SkipRecord>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ParseWorkbookRequest {
    pub bytes: Vec<u8>,
    #[serde(default)]
    pub hint: Option<String>,
    #[serde(default)]
    pub file_stem: Option<String>,
    #[serde(default)]
    pub cohort_mode: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LayoutHint {
    Single,
    CohortSheets,
    CohortIdLong,
    CohortIdWide,
}

impl LayoutHint {
    pub fn parse(value: &str) -> Result<Self, DomainError> {
        match value {
            "single" => Ok(Self::Single),
            "cohort-sheets" => Ok(Self::CohortSheets),
            "cohort-id-long" => Ok(Self::CohortIdLong),
            "cohort-id-wide" => Ok(Self::CohortIdWide),
            other => Err(DomainError::invalid(format!("unknown layout hint {other}"))),
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Single => "single",
            Self::CohortSheets => "cohort-sheets",
            Self::CohortIdLong => "cohort-id-long",
            Self::CohortIdWide => "cohort-id-wide",
        }
    }
}

#[derive(Clone, Debug)]
struct SheetTable {
    name: String,
    headers: Vec<String>,
    rows: Vec<Vec<String>>,
}

fn cell_text(value: &Data) -> String {
    match value {
        Data::Empty => String::new(),
        Data::String(s) => s.clone(),
        Data::Float(f) => {
            if f.fract() == 0.0 {
                format!("{f:.0}")
            } else {
                f.to_string()
            }
        }
        Data::Int(i) => i.to_string(),
        Data::Bool(b) => b.to_string(),
        Data::DateTime(dt) => dt.to_string(),
        Data::DateTimeIso(s) | Data::DurationIso(s) => s.clone(),
        Data::Error(e) => format!("{e:?}"),
    }
}

fn load_sheets(bytes: &[u8]) -> Result<Vec<SheetTable>, DomainError> {
    let cursor = Cursor::new(bytes.to_vec());
    let mut workbook =
        open_workbook_auto_from_rs(cursor).map_err(|e| DomainError::invalid(format!("unreadable workbook: {e}")))?;
    let names = workbook.sheet_names().to_vec();
    if names.len() > MAX_WORKBOOK_SHEETS {
        return Err(DomainError::invalid("workbook exceeds the sheet bound"));
    }
    let mut sheets = Vec::new();
    for name in names {
        let range = workbook
            .worksheet_range(&name)
            .map_err(|e| DomainError::invalid(format!("unreadable sheet {name}: {e}")))?;
        let mut rows_iter = range.rows();
        let Some(header_row) = rows_iter.next() else {
            continue;
        };
        let headers: Vec<String> = header_row.iter().map(cell_text).collect();
        if headers.iter().all(|h| h.trim().is_empty()) {
            continue;
        }
        let rows: Vec<Vec<String>> = rows_iter
            .take(MAX_WORKBOOK_ROWS)
            .map(|row| row.iter().map(cell_text).collect())
            .collect();
        if rows.is_empty() && headers.iter().all(|h| h.trim().is_empty()) {
            continue;
        }
        sheets.push(SheetTable { name, headers, rows });
    }
    if sheets.is_empty() {
        return Err(DomainError::invalid(format!("empty workbook. {LAYOUT_DOC}")));
    }
    Ok(sheets)
}

fn detect_layout(sheets: &[SheetTable]) -> LayoutHint {
    let headers = &sheets[0].headers;
    if is_cohort_long(headers) {
        return LayoutHint::CohortIdLong;
    }
    if is_wide_day(headers) {
        return LayoutHint::CohortIdWide;
    }
    if is_wide_subject(headers) {
        return LayoutHint::CohortIdWide;
    }
    if sheets.len() >= 2 {
        return LayoutHint::CohortSheets;
    }
    LayoutHint::Single
}

fn require_header(headers: &[String], name: &str) -> Result<usize, DomainError> {
    header_index(headers, name).ok_or_else(|| DomainError::invalid(format!("missing header {name}. {LAYOUT_DOC}")))
}

const MAX_WORKBOOK_SHEETS: usize = 256;
const MAX_WORKBOOK_ROWS: usize = 1_000_000;

fn parse_single_sheet(sheet: &SheetTable, subject_id: &str) -> Result<CohortSubject, DomainError> {
    let activity = if is_clocklab(&sheet.headers) && !is_two_column(&sheet.headers) {
        let d1 = require_header(&sheet.headers, "day 1")?;
        let d2 = require_header(&sheet.headers, "day 2")?;
        let d3 = require_header(&sheet.headers, "day 3")?;
        clocklab_series(&sheet.rows, d1, d2, d3)
    } else if is_two_column(&sheet.headers) {
        let t = require_header(&sheet.headers, "time")?;
        let a = require_header(&sheet.headers, "activity")?;
        let pairs: Vec<(String, String)> = sheet
            .rows
            .iter()
            .map(|row| (cell(row, t).to_string(), cell(row, a).to_string()))
            .collect();
        two_column_series(&pairs)
    } else {
        return Err(DomainError::invalid(format!(
            "workbook does not match a documented single-recording layout. {LAYOUT_DOC}"
        )));
    };
    if activity.is_empty() {
        return Err(DomainError::invalid("Please provide valid activity data"));
    }
    Ok(CohortSubject {
        subject_id: subject_id.to_string(),
        activity,
    })
}

fn claim_or_skip(
    kept: &mut Vec<CohortSubject>,
    skipped: &mut Vec<SkipRecord>,
    claimed: &mut Vec<String>,
    subject_id: String,
    parsed: Result<Vec<f64>, String>,
) {
    match parsed {
        Ok(activity) if !activity.is_empty() && crate::domain::detect_days_from_data(&activity).is_some() => {
            if claimed.iter().any(|id| id == &subject_id) {
                skipped.push(SkipRecord {
                    subject_id,
                    reason: "duplicate".into(),
                });
            } else {
                claimed.push(subject_id.clone());
                kept.push(CohortSubject { subject_id, activity });
            }
        }
        Ok(_) => skipped.push(SkipRecord {
            subject_id,
            reason: "unscoreable".into(),
        }),
        Err(reason) => skipped.push(SkipRecord { subject_id, reason }),
    }
}

fn parse_cohort_sheets(sheets: &[SheetTable]) -> WorkbookParse {
    let mut subjects = Vec::new();
    let mut skipped = Vec::new();
    let mut claimed = Vec::new();
    for sheet in sheets {
        let parsed = parse_single_sheet(sheet, &sheet.name)
            .map(|s| s.activity)
            .map_err(|e| e.to_string());
        claim_or_skip(&mut subjects, &mut skipped, &mut claimed, sheet.name.clone(), parsed);
    }
    WorkbookParse {
        layout: LayoutHint::CohortSheets.as_str().into(),
        subjects,
        skipped,
    }
}

fn group_ids(sheet: &SheetTable, id_col: usize) -> Vec<String> {
    let mut ids = Vec::new();
    for row in &sheet.rows {
        let id = cell(row, id_col).trim().to_string();
        if id.is_empty() {
            continue;
        }
        if !ids.iter().any(|seen| seen == &id) {
            ids.push(id);
        }
    }
    ids
}

fn parse_long(sheet: &SheetTable) -> Result<WorkbookParse, DomainError> {
    if !is_cohort_long(&sheet.headers) {
        return Err(DomainError::invalid(format!(
            "cohort-id-long requires subject_id, time, and activity. {LAYOUT_DOC}"
        )));
    }
    let id_col = require_header(&sheet.headers, "subject_id")?;
    let t = require_header(&sheet.headers, "time")?;
    let a = require_header(&sheet.headers, "activity")?;
    let mut subjects = Vec::new();
    let mut skipped = Vec::new();
    let mut claimed = Vec::new();
    for row in &sheet.rows {
        if cell(row, id_col).trim().is_empty() {
            skipped.push(SkipRecord {
                subject_id: String::new(),
                reason: "blank subject_id".into(),
            });
        }
    }
    for id in group_ids(sheet, id_col) {
        let pairs: Vec<(String, String)> = sheet
            .rows
            .iter()
            .filter(|row| cell(row, id_col).trim() == id)
            .map(|row| (cell(row, t).to_string(), cell(row, a).to_string()))
            .collect();
        let activity = two_column_series(&pairs);
        claim_or_skip(&mut subjects, &mut skipped, &mut claimed, id, Ok(activity));
    }
    Ok(WorkbookParse {
        layout: LayoutHint::CohortIdLong.as_str().into(),
        subjects,
        skipped,
    })
}

fn parse_wide(sheet: &SheetTable) -> Result<WorkbookParse, DomainError> {
    let mut subjects = Vec::new();
    let mut skipped = Vec::new();
    let mut claimed = Vec::new();
    if is_wide_day(&sheet.headers) {
        let id_col = require_header(&sheet.headers, "subject_id")?;
        let d1 = require_header(&sheet.headers, "day 1")?;
        let d2 = require_header(&sheet.headers, "day 2")?;
        let d3 = require_header(&sheet.headers, "day 3")?;
        for id in group_ids(sheet, id_col) {
            let rows: Vec<Vec<String>> = sheet
                .rows
                .iter()
                .filter(|row| cell(row, id_col).trim() == id)
                .cloned()
                .collect();
            let activity = clocklab_series(&rows, d1, d2, d3);
            claim_or_skip(&mut subjects, &mut skipped, &mut claimed, id, Ok(activity));
        }
    } else if is_wide_subject(&sheet.headers) {
        let t = 0usize;
        for (col, header) in sheet.headers.iter().enumerate().skip(1) {
            let id = header.trim().to_string();
            if id.is_empty() {
                continue;
            }
            let pairs: Vec<(String, String)> = sheet
                .rows
                .iter()
                .map(|row| (cell(row, t).to_string(), cell(row, col).to_string()))
                .collect();
            let activity = two_column_series(&pairs);
            claim_or_skip(&mut subjects, &mut skipped, &mut claimed, id, Ok(activity));
        }
    } else {
        return Err(DomainError::invalid(format!(
            "cohort-id-wide header matches neither documented wide shape. {LAYOUT_DOC}"
        )));
    }
    Ok(WorkbookParse {
        layout: LayoutHint::CohortIdWide.as_str().into(),
        subjects,
        skipped,
    })
}

pub fn parse_workbook(request: ParseWorkbookRequest) -> Result<WorkbookParse, DomainError> {
    let sheets = load_sheets(&request.bytes)?;
    let detected = detect_layout(&sheets);
    let layout = match request.hint.as_deref() {
        Some(hint) => LayoutHint::parse(hint)?,
        None => detected,
    };
    if request.cohort_mode && layout == LayoutHint::Single {
        return Err(DomainError::invalid(format!(
            "cohort mode rejected a single-recording workbook. {LAYOUT_DOC}"
        )));
    }
    let stem = request.file_stem.unwrap_or_else(|| "subject".into());
    match layout {
        LayoutHint::Single => {
            let subject = parse_single_sheet(&sheets[0], &stem)?;
            Ok(WorkbookParse {
                layout: layout.as_str().into(),
                subjects: vec![subject],
                skipped: Vec::new(),
            })
        }
        LayoutHint::CohortSheets => Ok(parse_cohort_sheets(&sheets)),
        LayoutHint::CohortIdLong => parse_long(&sheets[0]),
        LayoutHint::CohortIdWide => parse_wide(&sheets[0]),
    }
}
