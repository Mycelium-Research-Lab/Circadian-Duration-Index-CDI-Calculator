# Threat model

Classification: public research tool. Recordings stay on the operator machine.

## Assets

- Subject activity recordings (CSV, TXT, Excel, manual paste)
- Baseline JSON files
- Scored results, cohort tables, and PDF reports
- GPL-3.0 source and built binaries

## Trust boundaries

- Untrusted local files: CSV, TXT, `.xlsx`, `.xls`, and baseline JSON
- Trusted engine: `cdi-core` parsers and scorers
- Adapter storage: browser local storage, Tauri app-data, CLI file paths

## Threats and controls

| Threat | Control |
| --- | --- |
| Malformed CSV or Excel crashes or hangs the parser | Reject with a local error. Fuzz untrusted parsers in Phase 5. |
| Oversized workbook exhausts memory | Bound parse work to documented layouts. Skip bad subjects. Fail the run if every subject is skipped. |
| Formula injection in CSV or PDF export | Sanitize leading `=`, `+`, `-`, `@` in exported cells. |
| Baseline file with unexpected schema | Reject any `schemaVersion` other than `"1"`. Scoring still runs. Comparison stays off. |
| Accidental overwrite of a stored baseline | Confirm before replacing the active baseline. |
| Network exfiltration | Engine and UI are offline. No upload of recordings or baselines. |
| Supply-chain compromise | `cargo audit`, `cargo deny`, lockfiles, SBOM. |

## Out of model

This tool is not a medical device, not a GovCon production system, and not a multi-user server. There is no login, no remote API, and no CUI store.
