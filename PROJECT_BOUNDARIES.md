# PROJECT_BOUNDARIES.md

Status: LOCKED
Contract: public research tool, not an awarded GovCon contract
Solicitation / order: none
Agency: none
Mycelium role: public research lab maintainer
Classification: public
Phase 0 lock date: 2026-12-26
Phase 0 locked by: Joey Taylor, product owner
Change control: Joey Taylor written approval required; log every change in DECISIONS.md
Product: Circadian Duration Index (CDI) Calculator V5
Repo: https://github.com/Mycelium-Research-Lab/Circadian-Duration-Index-CDI-Calculator
Baseline tag: v4.0.1
Work branch: v5
Convention: Mycelium_GovCon_Coding_Convention_v1.md

## 1. Contract and Requirements

### 1.1 Requirement register

| ID | Statement | Acceptance criteria | Deadline |
| --- | --- | --- | --- |
| REQ-GOLDEN | Keep v4.0.1 CDI, period, ML, and CSV/manual workflow bit-identical on the animal golden path | `tests/unit/golden_lock.rs` matches `tests/golden/*` | V5 ship |
| REQ-EXCEL | Import single-recording and cohort Excel workbooks | Parsers accept documented layouts on all three surfaces | V5 ship |
| REQ-BASELINE | Store, export, import, and compare one baseline | Drift and settings-mismatch flags match the locked math | V5 ship |
| REQ-COHORT | Score a cohort, flag drift, list skips, open a row | Table, skip list, and drill-in match single-subject scores | V5 ship |
| REQ-PDF | Emit a PDF lab report | Report contains locked contents, including cohort cover when batched | V5 ship |
| REQ-SURFACES | Keep Pages WASM, Windows Tauri `.exe`, and CLI | Same engine scores the same file on all three surfaces | V5 ship |
| REQ-README | Document mouse and estimated human thresholds plus format examples | README table and copy-paste examples exist | V5 ship |
| REQ-GPL | Keep GPL-3.0 with a recorded convention exception | LICENSE stays GPL-3.0; `cargo deny` allows it for this repo | V5 ship |

### 1.2 Milestones

| Milestone | Date | Evidence packet required |
| --- | --- | --- |
| M1 V5 ship | merge of `v5` when golden tests still match | TREE.md, RTM.md, test/clippy/audit/deny/parser-edge reports, Phase 5 Adversarial and Pentest Verification Summary, sbom/, RUNBOOK.md, UI Reviewer PASS, DDD Reviewer PASS, lightweight VPAT/ACR |

### 1.3 Stakeholders

| Role | Organization | Authority |
| --- | --- | --- |
| Product owner | Joey Taylor / Mycelium Research Lab | scope, acceptance, merge |
| Mycelium Technical Lead | Mycelium Research Lab LLC | engineering standard, this file |

## 2. Technical Specs

### 2.1 Languages and toolchain

- Language selection priority / tier: Priority 1 Rust for core, CLI, WASM, and Tauri. TypeScript strict React for the UI.
- Allowed languages: Rust 1.101.0 via `rust-toolchain.toml`; TypeScript `strict: true`
- Forbidden languages: untyped JavaScript in production UI after the V5 TypeScript split; any language not listed above
- Build: cargo, npm, Vite, Tauri v2, wasm-bindgen 0.2.100
- Verification tier: Verification Tier 1 Standard
- Formal verification (deliverable): none, ADR-002
- Formal verification (internal sandbox only): Rattle + AnTT not used

Rust 1.83.0 cannot resolve the Tauri `atk` crate that requires edition2024. The pin is 1.101.0, recorded in ADR-004.

### 2.2 Target OS and hardware

- OS: Windows 10/11 for the `.exe`; modern browser for Pages; Linux/macOS/Windows for CLI
- Architecture: x86_64 Windows desktop; WASM32 for Pages
- Hardware class: operator workstation
- Network: fully offline at runtime

### 2.3 Performance and memory budgets

- Latency: sample score completes locally in interactive time on a laptop
- Throughput: one operator scoring local files
- Memory: cohort of local recordings that fit workstation RAM
- Concurrency: one local process
- Startup / recovery: cold start from local files; no server

### 2.4 Interfaces

- Public APIs: `cdi-core` commands; CLI `--sample`, `--json`, `--csv`, `--xlsx`, `--cohort`, `--baseline`, `--pdf`, `--help`, `--version`; WASM and Tauri JSON commands
- Inbound data: manual text, CSV, TXT, `.xlsx`, `.xls`, baseline JSON, supervised model JSON
- Outbound data: JSON, CSV, PDF on the local machine
- Identity: none
- No undocumented listener, port, or admin interface

### 2.5 Crypto and FIPS 140-3

- FIPS 140-3 required: no
- Allowed modules: none required
- TLS: not used at runtime
- At-rest encryption: OS defaults for local files
- Randomness: ML seed is caller-supplied; default sample seed 42
- Custom crypto: forbidden

### 2.6 User interface

- Theme: Command Dark + Daylight Technical
- Type: IBM Plex Sans + IBM Plex Mono, self-hosted
- UI Reviewer gate: mandatory
- Color semantics: crimson critical/error; amber warning; cyan or muted slate info; emerald validated/healthy only
- Cartographic exception: not used
- Full UI state coverage: loading, empty, error, offline-ready
- Government-grade data formatting: tabular numerals, CSV/PDF export, print stylesheet
- Environment chrome: public research tool, offline, no signed-in user
- Safe operator workflows: confirm before replacing a stored baseline
- VPAT / ACR: lightweight report at Phase 6

### 2.7 Domain-Driven Design

- Glossary: `docs/ubiquitous-language.md`
- Bounded contexts: Scoring, ML, Intake, Comparison, Reporting, Presentation
- Context map: `docs/architecture.md`
- DDD depth per module:

| Module / context | Depth | Notes |
| --- | --- | --- |
| Scoring | full tactical DDD | existing value objects |
| ML | existing module | same outputs, schema v1.0 |
| Intake | no aggregates | ACL parsers |
| Comparison | CRUD / read model | baseline compare |
| Reporting | CRUD / read model | PDF and CSV |
| Presentation | no aggregates | adapters |

- Layering: Domain / Application / Infrastructure adapters / Presentation
- DDD Reviewer gate: mandatory on domain, boundary, ACL, or glossary PRs

## 3. Hard Restrictions and Guardrails

### 3.1 Banned libraries and licenses

- Banned licenses: GPL and AGPL, except GPL-3.0 for this repository under ADR-001
- Banned crates / packages: none named beyond license policy
- Allowed registries: crates.io, npm
- `cargo-deny` policy: `deny.toml`
- CVE fail floor: Critical and High fail CI

### 3.2 Air-gap and network limits

- Build network: online with lockfiles
- Runtime network: deny-all
- CDN and third-party hosts: forbidden at runtime; fonts self-hosted
- Telemetry: forbidden

### 3.3 Data classification

| Class | Present | Handling |
| --- | --- | --- |
| Public | yes | sample CSV and published methods |
| CUI | no | |
| PII | no | operator files stay local |
| HIPAA / PHI | no | |
| FERPA | no | |
| Agency-named other | no | |

Rules:

- Development uses the built-in sample and synthetic fixtures.
- Secrets never live in git, logs, screenshots, prompts, or crash dumps.

### 3.4 Security and compliance mandates

- NIST SSDF phases via this convention
- Section 508 / WCAG 2.1 AA target; lightweight VPAT/ACR at Phase 6
- SAST: clippy `-D warnings` plus cargo audit
- Logging: local errors with reference IDs; no remote log sink

## 4. Explicitly Out of Scope and Change Control

### 4.1 Out of scope

- Relicensing to MIT, Apache-2.0, or dual license
- Dropping Pages, Tauri, or CLI
- Verification Tier 2 proofs
- Changing v4 CDI math, JS-compatible rounding, or ML feature schema v1.0
- An Animal/Human toggle or automatic species defaults
- Uploading recordings or baselines
- Richardson sign-off as a release gate
- NCEM / .NET overlay stack

### 4.2 Change control

1. A proposed scope change is written with impact on requirements, security, and the evidence packet.
2. Work does not start until Joey Taylor written approval is received.
3. The approval, date, and requirement ID changes are logged in `DECISIONS.md`.
4. `RTM.md` and this file are updated in the same change set as the code.

No verbal-only scope additions.
