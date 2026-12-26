#![deny(warnings)]
// Purpose:         main.rs for CDI Calculator V5.
// Requirement IDs: REQ-SURFACES
// Invariants:      Keep v4 CDI math and glossary labels. No network at runtime.
// Failure Modes:   Invalid input fails closed or leaves prior state. Parsers do not panic.
#![forbid(unsafe_code)]

use std::env;
use std::fs;
use std::io::{self, Read};
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use cdi_core::intake::{CohortSubject, SkipRecord};
use cdi_core::{
    analyze_activity, build_report, compare_baseline, parse_activity_input, parse_baseline_json, parse_workbook,
    render_pdf, score_cohort, AnalyzeRequest, BaselineSettings, BuildReportRequest, CohortSettings,
    CompareBaselineRequest, ParseWorkbookRequest, ScoreCohortRequest, APP_VERSION,
};

fn usage() {
    eprintln!(
        "CDI Calculator CLI {APP_VERSION}
Usage:
  cdi-cli [--sample] [--json] [--csv PATH] [--xlsx PATH] [--cohort PATH] [--baseline PATH] [--pdf PATH]
  cdi-cli --csv -
  cdi-cli --version

Reads CSV/TXT, Excel, cohort workbook, folder, stdin, or the built-in 3-day sample.
--csv, --xlsx, --cohort, and --sample are mutually exclusive.
Bare CLI loads the sample. --json with no input fails with the v4 missing-data error.
Excel single-recording: --xlsx PATH (.xlsx or .xls), first sheet, ClockLab day 1/2/3 or time+activity.
Cohort workbook layouts: sheet-per-subject; subject_id,time,activity; time plus subject columns; subject_id,day 1,day 2,day 3.
Folder --cohort PATH scans .csv .txt .xlsx .xls non-recursively, sorted by file name.
Offline. No network. Engine: crates/cdi-core."
    );
}

fn fail(msg: impl AsRef<str>, code: u8) -> ExitCode {
    eprintln!("{}", msg.as_ref());
    ExitCode::from(code)
}

fn flag_value(args: &[String], name: &str) -> Option<String> {
    args.iter().position(|a| a == name).map(|i| {
        args.get(i + 1)
            .cloned()
            .filter(|v| !v.starts_with("--"))
            .unwrap_or_else(|| "-".into())
    })
}

fn read_csv(path: &str) -> Result<String, String> {
    if path == "-" {
        let mut buf = String::new();
        io::stdin()
            .read_to_string(&mut buf)
            .map_err(|_| "failed to read stdin".to_string())?;
        Ok(buf)
    } else {
        fs::read_to_string(path).map_err(|e| format!("failed to read {path}: {e}"))
    }
}

fn stem(path: &Path) -> String {
    path.file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("subject")
        .to_string()
}

fn load_baseline(path: &str) -> Option<cdi_core::BaselineRecord> {
    match fs::read_to_string(path) {
        Ok(text) => parse_baseline_json(&text).ok(),
        Err(_) => None,
    }
}

fn settings_from_response(response: &cdi_core::AnalyzeResponse) -> BaselineSettings {
    BaselineSettings {
        strong_threshold: response.thresholds.strong,
        moderate_threshold: response.thresholds.moderate,
        period_hours: Some(response.period_hours),
        auto_non24_period: true,
        enable_period_lengthening: response.phase_shift_applied,
        artifacts_on: false,
    }
}

fn write_pdf(path: &str, request: BuildReportRequest) -> Result<(), String> {
    let model = build_report(request);
    let bytes = render_pdf(&model);
    fs::write(path, bytes).map_err(|e| format!("failed to write PDF {path}: {e}"))
}

fn parse_single_file(path: &Path) -> Result<CohortSubject, SkipRecord> {
    let id = stem(path);
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let parsed = match ext.as_str() {
        "csv" | "txt" => fs::read_to_string(path)
            .map_err(|e| e.to_string())
            .and_then(|text| parse_activity_input(&text, "csv").map_err(|e| e.to_string()))
            .map(|p| p.activity),
        "xlsx" | "xls" => fs::read(path)
            .map_err(|e| e.to_string())
            .and_then(|bytes| {
                parse_workbook(ParseWorkbookRequest {
                    bytes,
                    hint: Some("single".into()),
                    file_stem: Some(id.clone()),
                    cohort_mode: false,
                })
                .map_err(|e| e.to_string())
            })
            .and_then(|wb| {
                wb.subjects
                    .into_iter()
                    .next()
                    .map(|s| s.activity)
                    .ok_or_else(|| "empty workbook".into())
            }),
        _ => Err("unsupported extension".into()),
    };
    match parsed {
        Ok(activity) if !activity.is_empty() => Ok(CohortSubject {
            subject_id: id,
            activity,
        }),
        Ok(_) => Err(SkipRecord {
            subject_id: id,
            reason: "unscoreable".into(),
        }),
        Err(reason) => Err(SkipRecord { subject_id: id, reason }),
    }
}

fn cohort_from_path(path: &str) -> Result<(Vec<CohortSubject>, Vec<SkipRecord>), String> {
    let p = PathBuf::from(path);
    if p.is_dir() {
        let mut files: Vec<PathBuf> = fs::read_dir(&p)
            .map_err(|e| format!("failed to read {path}: {e}"))?
            .filter_map(|e| e.ok().map(|e| e.path()))
            .filter(|f| f.is_file())
            .filter(|f| {
                matches!(
                    f.extension()
                        .and_then(|e| e.to_str())
                        .unwrap_or("")
                        .to_ascii_lowercase()
                        .as_str(),
                    "csv" | "txt" | "xlsx" | "xls"
                )
            })
            .collect();
        files.sort_by(|a, b| a.file_name().cmp(&b.file_name()));
        let mut subjects = Vec::new();
        let mut skipped = Vec::new();
        let mut claimed: Vec<String> = Vec::new();
        for file in files {
            match parse_single_file(&file) {
                Ok(subject) => {
                    if claimed.iter().any(|id| id == &subject.subject_id) {
                        skipped.push(SkipRecord {
                            subject_id: subject.subject_id,
                            reason: "duplicate".into(),
                        });
                    } else {
                        claimed.push(subject.subject_id.clone());
                        subjects.push(subject);
                    }
                }
                Err(skip) => skipped.push(skip),
            }
        }
        return Ok((subjects, skipped));
    }
    let ext = p
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    if ext == "csv" || ext == "txt" {
        let subject =
            parse_single_file(&p).map_err(|s| format!("every subject skipped: {} ({})", s.subject_id, s.reason))?;
        return Ok((vec![subject], Vec::new()));
    }
    let bytes = fs::read(&p).map_err(|e| format!("failed to read {path}: {e}"))?;
    let parsed = parse_workbook(ParseWorkbookRequest {
        bytes,
        hint: None,
        file_stem: Some(stem(&p)),
        cohort_mode: true,
    })
    .map_err(|e| e.to_string())?;
    Ok((parsed.subjects, parsed.skipped))
}

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();
    if args.iter().any(|a| a == "-h" || a == "--help") {
        usage();
        return ExitCode::SUCCESS;
    }
    if args.iter().any(|a| a == "--version" || a == "-V") {
        println!("{APP_VERSION}");
        return ExitCode::SUCCESS;
    }

    let sample = args.iter().any(|a| a == "--sample");
    let csv = flag_value(&args, "--csv");
    let xlsx = flag_value(&args, "--xlsx");
    let cohort = flag_value(&args, "--cohort");
    let baseline_path = flag_value(&args, "--baseline");
    let pdf_path = flag_value(&args, "--pdf");
    let json = args.iter().any(|a| a == "--json");
    let input_flags = [sample, csv.is_some(), xlsx.is_some(), cohort.is_some()]
        .into_iter()
        .filter(|v| *v)
        .count();
    if input_flags > 1 {
        return fail("--csv, --xlsx, --cohort, and --sample are mutually exclusive", 2);
    }

    let baseline = baseline_path.as_deref().and_then(load_baseline);

    if let Some(path) = cohort {
        let (subjects, skipped) = match cohort_from_path(&path) {
            Ok(v) => v,
            Err(e) => return fail(e, 1),
        };
        let settings = CohortSettings {
            strong_threshold: 0.33,
            moderate_threshold: 0.66,
            period_hours: Some(24.0),
            auto_non24_period: true,
            enable_period_lengthening: false,
            artifacts_on: false,
        };
        match score_cohort(ScoreCohortRequest {
            subjects,
            skipped,
            settings,
            baseline: baseline.clone(),
            seed: Some(42),
        }) {
            Ok(result) => {
                if json || pdf_path.is_none() {
                    match serde_json::to_string_pretty(&result) {
                        Ok(text) => println!("{text}"),
                        Err(err) => return fail(err.to_string(), 1),
                    }
                }
                if let Some(path) = pdf_path {
                    if let Err(e) = write_pdf(
                        &path,
                        BuildReportRequest {
                            subject_id: None,
                            response: None,
                            cohort: Some(result),
                            baseline,
                            comparison: None,
                        },
                    ) {
                        return fail(e, 1);
                    }
                }
                return ExitCode::SUCCESS;
            }
            Err(err) => return fail(err.to_string(), 1),
        }
    }

    let mut request = AnalyzeRequest {
        seed: Some(42),
        ..AnalyzeRequest::default()
    };
    if sample || (args.is_empty() && !json) {
        request.load_sample = true;
    } else if let Some(path) = csv {
        match read_csv(&path) {
            Ok(text) => {
                request.csv_text = Some(text);
                request.input_kind = Some("csv".into());
            }
            Err(e) => return fail(e, 2),
        }
    } else if let Some(path) = xlsx {
        let bytes = match fs::read(&path) {
            Ok(b) => b,
            Err(e) => return fail(format!("failed to read {path}: {e}"), 2),
        };
        match parse_workbook(ParseWorkbookRequest {
            bytes,
            hint: Some("single".into()),
            file_stem: Some(stem(Path::new(&path))),
            cohort_mode: false,
        }) {
            Ok(parsed) => {
                request.activity = parsed.subjects.into_iter().next().map(|s| s.activity);
                request.input_kind = Some("activity".into());
            }
            Err(e) => return fail(e.to_string(), 1),
        }
    }

    match analyze_activity(request) {
        Ok(response) => {
            let comparison = baseline.as_ref().and_then(|record| {
                compare_baseline(CompareBaselineRequest {
                    current: response.clone(),
                    baseline: record.clone(),
                    settings: settings_from_response(&response),
                })
                .ok()
            });
            if json || pdf_path.is_none() {
                match serde_json::to_string_pretty(&response) {
                    Ok(text) => println!("{text}"),
                    Err(err) => return fail(err.to_string(), 1),
                }
            }
            if let Some(path) = pdf_path {
                if let Err(e) = write_pdf(
                    &path,
                    BuildReportRequest {
                        subject_id: Some("subject".into()),
                        response: Some(response.clone()),
                        cohort: None,
                        baseline: baseline.clone(),
                        comparison,
                    },
                ) {
                    return fail(e, 1);
                }
            }
            ExitCode::SUCCESS
        }
        Err(err) => fail(err.to_string(), 1),
    }
}
