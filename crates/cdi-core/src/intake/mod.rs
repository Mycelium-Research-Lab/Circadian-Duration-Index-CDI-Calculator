// Purpose:         Export workbook, series, and header intake types.
// Requirement IDs: REQ-EXCEL, REQ-GOLDEN
// Invariants:      Cohort and single-subject intake share the same subject record.
// Failure Modes:   Parse failures stay IntakeError values for the host.
//! Intake ACL: CSV stays in application::csv. Excel layouts map to activity series plus subject id.

mod headers;
mod series;
mod workbook;

pub use workbook::{parse_workbook, CohortSubject, LayoutHint, ParseWorkbookRequest, SkipRecord, WorkbookParse};
