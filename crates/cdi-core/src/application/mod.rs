// Purpose:         Export typed analysis, intake, and report commands.
// Requirement IDs: REQ-SURFACES
// Invariants:      Hosts call the same request and response types.
// Failure Modes:   Invalid requests return DomainError. No host-specific scoring lives here.
//! Application façade: typed commands consumed by Tauri IPC and the WASM fallback.

mod csv;
mod service;

pub use csv::{parse_activity_input, ParsedActivity};

pub fn csv_sample() -> &'static str {
    csv::SAMPLE_CSV
}
pub use service::{
    analyze_activity, detect_artifacts_command, evaluate_supervised_model, export_report, suggest_thresholds,
    AnalyzeRequest, AnalyzeResponse, ExportReport, SupervisedEvalRequest,
};
