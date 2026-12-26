//! Intake ACL: CSV stays in application::csv. Excel layouts map to activity series plus subject id.

mod headers;
mod series;
mod workbook;

pub use workbook::{parse_workbook, CohortSubject, LayoutHint, ParseWorkbookRequest, SkipRecord, WorkbookParse};
