# Architecture

One Rust engine in `crates/cdi-core` serves GitHub Pages WASM, the Windows Tauri `.exe`, and the CLI. Work is on branch `v5`. Tag `v4.0.1` is the research archive.

## Surfaces

```text
Pages UI  --WASM-->  cdi-wasm  --+
Tauri UI  --IPC--->  src-tauri --+--> cdi-core
CLI       -------->  cdi-cli   --+
```

All three surfaces call the same commands. Persistence and file picking live in adapters. The engine never opens a network socket and never reads app-data or browser storage.

## Bounded contexts

| Context | Depth | Notes |
| --- | --- | --- |
| Scoring | Full tactical DDD on existing value objects | `CdiScore`, `CircadianPeriod`, `TimeResolution`, `ThresholdCalibration`, `ActivitySeries`. No new aggregates unless a V5 invariant needs one. |
| ML | Existing module, same outputs | Feature schema v1.0 stays. ML values are stored on a baseline and shown in comparison. They do not drive the drift flag. |
| Intake | ACL parsers | CSV, manual, Excel, and cohort layouts map into `ActivitySeries` plus subject id. |
| Comparison | Read model | Compare current result to one stored baseline. |
| Reporting | Read model | PDF and CSV from the same result model. |
| Presentation | Adapters | Pages, Tauri, CLI. |

## Layering

```text
Presentation (React, Tauri, CLI)
        |
Application commands (analyze, parse_workbook, score_cohort, compare_baseline, render_pdf)
        |
Domain scoring + ML (zero UI and filesystem dependency)
        |
Intake ACL parsers (Excel/CSV/manual -> ActivitySeries)
```

Intake is an anti-corruption layer. External workbook headers and file names stop at the parser. Downstream scoring sees `ActivitySeries` and subject id only.

## Data flow

Single subject: load recording, parse to activity series, score with typed thresholds, render Results and ML, export PDF/JSON/CSV.

Cohort: load workbook or multi-file set, parse each subject, score with one settings set, attach baseline drift, open any row into Results and ML.

Baseline: score a control recording, store one active record in adapter storage, export or import the same JSON file. CLI takes `--baseline PATH`.

## V5 modules in cdi-core

- `domain`: v4 CDI, period, filtering, value objects
- `ml`: current pattern, clustering, longitudinal, supervised modules
- `intake`: CSV, manual, Excel single-recording, Excel cohort
- `baseline`: serialize, deserialize, compare. No disk I/O
- `cohort`: score many subjects, attach drift, return table plus per-subject results
- `report`: `ReportModel` and PDF bytes
- `application`: v4 commands plus V5 commands
