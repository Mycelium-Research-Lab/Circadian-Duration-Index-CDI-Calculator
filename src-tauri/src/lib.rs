#![deny(warnings)]
// Purpose:         Expose Tauri IPC commands that call the same cdi-core engine.
// Requirement IDs: REQ-SURFACES
// Invariants:      Desktop scoring matches CLI and WASM results. The host stays offline.
// Failure Modes:   Engine errors return to the UI. The process does not panic on bad input.
#![deny(unsafe_code)]

use cdi_core::{
    analyze_activity as core_analyze, build_report, compare_baseline as core_compare, detect_artifacts_command,
    evaluate_supervised_model as core_eval, export_report as core_export, parse_activity_input, parse_baseline_json,
    parse_workbook as core_parse, render_pdf as core_pdf, score_cohort as core_cohort,
    suggest_thresholds as core_suggest, AnalyzeRequest, AnalyzeResponse, BuildReportRequest, CircadianFeatures,
    CompareBaselineRequest, ExportReport, ParseWorkbookRequest, ParsedActivity, ScoreCohortRequest, APP_VERSION,
};
use std::fs;
use std::path::PathBuf;
use tauri::Manager;

#[tauri::command]
fn app_version() -> String {
    APP_VERSION.to_string()
}

#[tauri::command]
fn analyze_activity(request: AnalyzeRequest) -> Result<AnalyzeResponse, String> {
    core_analyze(request).map_err(|e| e.to_string())
}

#[tauri::command]
fn detect_artifacts(request: AnalyzeRequest) -> Result<cdi_core::ml::ArtifactReport, String> {
    detect_artifacts_command(request).map_err(|e| e.to_string())
}

#[tauri::command]
fn suggest_thresholds(request: AnalyzeRequest) -> Result<cdi_core::ml::ThresholdSuggestion, String> {
    core_suggest(request).map_err(|e| e.to_string())
}

#[tauri::command]
fn evaluate_supervised_model(
    model: serde_json::Value,
    features: CircadianFeatures,
) -> Result<cdi_core::ml::SupervisedInference, String> {
    core_eval(&model, &features).map_err(|e| e.to_string())
}

#[tauri::command]
fn export_report(response: AnalyzeResponse) -> Result<ExportReport, String> {
    Ok(core_export(&response))
}

#[tauri::command]
fn parse_activity(text: String, kind: String) -> Result<ParsedActivity, String> {
    parse_activity_input(&text, &kind).map_err(|e| e.to_string())
}

#[tauri::command]
fn parse_workbook(
    bytes: Vec<u8>,
    hint: Option<String>,
    file_stem: Option<String>,
    cohort_mode: Option<bool>,
) -> Result<cdi_core::WorkbookParse, String> {
    core_parse(ParseWorkbookRequest {
        bytes,
        hint,
        file_stem,
        cohort_mode: cohort_mode.unwrap_or(false),
    })
    .map_err(|e| e.to_string())
}

#[tauri::command]
fn compare_baseline(
    current: AnalyzeResponse,
    baseline: cdi_core::BaselineRecord,
    settings: cdi_core::BaselineSettings,
) -> Result<cdi_core::BaselineCompare, String> {
    core_compare(CompareBaselineRequest {
        current,
        baseline,
        settings,
    })
    .map_err(|e| e.to_string())
}

#[tauri::command]
fn score_cohort(request: ScoreCohortRequest) -> Result<cdi_core::CohortResult, String> {
    core_cohort(request).map_err(|e| e.to_string())
}

#[tauri::command]
fn render_pdf(request: BuildReportRequest) -> Result<Vec<u8>, String> {
    Ok(core_pdf(&build_report(request)))
}

fn baseline_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("cdi_baseline.json"))
}

#[tauri::command]
fn load_stored_baseline(app: tauri::AppHandle) -> Result<Option<cdi_core::BaselineRecord>, String> {
    let path = baseline_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }
    let text = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    parse_baseline_json(&text).map(Some).map_err(|e| e.to_string())
}

#[tauri::command]
fn save_stored_baseline(app: tauri::AppHandle, record: cdi_core::BaselineRecord) -> Result<(), String> {
    let path = baseline_path(&app)?;
    let text = serde_json::to_string_pretty(&record).map_err(|e| e.to_string())?;
    fs::write(path, text).map_err(|e| e.to_string())
}

#[tauri::command]
fn clear_stored_baseline(app: tauri::AppHandle) -> Result<(), String> {
    let path = baseline_path(&app)?;
    if path.exists() {
        fs::remove_file(path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn parse_baseline(text: String) -> Result<cdi_core::BaselineRecord, String> {
    parse_baseline_json(&text).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() -> Result<(), String> {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            app_version,
            analyze_activity,
            detect_artifacts,
            suggest_thresholds,
            evaluate_supervised_model,
            export_report,
            parse_activity,
            parse_workbook,
            compare_baseline,
            score_cohort,
            render_pdf,
            load_stored_baseline,
            save_stored_baseline,
            clear_stored_baseline,
            parse_baseline,
        ])
        .run(tauri::generate_context!())
        .map_err(|e| e.to_string())
}
