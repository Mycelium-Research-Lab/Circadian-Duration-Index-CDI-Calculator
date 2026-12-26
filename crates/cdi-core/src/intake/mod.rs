// Purpose:         mod.rs for CDI Calculator V5.
// Requirement IDs: REQ-EXCEL, REQ-GOLDEN
// Invariants:      Keep v4 CDI math and glossary labels. No network at runtime.
// Failure Modes:   Invalid input fails closed or leaves prior state. Parsers do not panic.
//! Intake ACL: CSV stays in application::csv. Excel layouts map to activity series plus subject id.

mod headers;
mod series;
mod workbook;

pub use workbook::{parse_workbook, CohortSubject, LayoutHint, ParseWorkbookRequest, SkipRecord, WorkbookParse};
