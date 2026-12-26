# Reviewer gates for V5

Date: 2026-12-26
These checklists are the merge evidence for the V5 rewrite. Result PASS is required before merge to `main`. Joey Taylor still owns the merge.
Rendered recheck: Daylight Technical and Command Dark at 1280 and 390 after the header wrap, baseline stamp, chart scroll, and PDF text fixes. Narrow scrollWidth matched innerWidth in both themes.

## UI Reviewer (mycelium.ui.reviewer.v1)

PR: v5 rewrite
Surfaces: CDI Results, ML & Pattern Analysis, Cohort, intake, baseline, charts
Themes inspected: Daylight Technical AND Command Dark (rendered)

[x] PR touches UI, CSS, layouts, badges, charts, or visual components

Intuitive UX and visual QA (both themes)
[x] Scannable: one primary action, no decorative chrome
[x] Clear hierarchy: heading / body / metadata readable at a glance
[x] Selection and focus clean: Orbital Cyan 2px solid offset, no glow
[x] IBM Plex Sans + IBM Plex Mono only
[x] WCAG 2.1 AA: text contrast 4.5:1+ on named token pairs
[x] Meaning not by color alone (micro-label or text equivalent)

Color semantics (never inverted)
[x] Critical / highest urgency / error / failure = crimson
[x] Warning / secondary urgency / caution = amber, distinct from crimson
[x] Low urgency / deferrable / info / interactive = cyan or muted slate
[x] Emerald = validated / healthy / approved / nominal ONLY
[x] Highest-urgency deadlines are not green
[x] Map choropleth N/A

Full UI state coverage
[x] Loading: reserved space while scoring
[x] Empty tables/views: clear explanation plus a next action
[x] Offline / stale data: session stamp and baseline last-saved time include a time zone
[x] Errors: human-readable banner with a reference ID

Government-grade data formatting and printability
[x] Tabular numerals
[x] Timestamps show an explicit time zone
[x] CSV/PDF export sanitizes formula injection
[x] @media print stylesheet

Environment, role, and data-classification chrome
[x] RESEARCH WORKBENCH · OFFLINE-READY · LOCAL RUST ENGINE
[x] Signed-in user and RBAC N/A: public research tool, no login

Safe operator workflows
[x] Unsaved-changes guard N/A: no multi-page form wizard
[x] Session-timeout N/A: no authenticated session
[x] Destructive baseline replace and clear use confirmation dialogs

VPAT / ACR and keyboard-first polish
[x] Skip-to-content link
[x] Modal focus trapping N/A: setting help is a non-modal panel
[x] Esc closes the open overlay
[x] Visible focus rings
[x] ARIA live regions for status announcements
[x] Lightweight VPAT / ACR attached at `docs/vpat-acr.md`

Result: PASS
Reviewer: Cursor
Date: 2026-12-26

## DDD Reviewer (mycelium.ddd.reviewer.v1)

PR: v5 rewrite
Contexts: Scoring, ML, Intake, Comparison, Reporting, Presentation
DDD depth: mixed

[x] PR touches domain types, ACL adapters, and glossary terms

Ubiquitous Language
[x] Types, APIs, schemas, UI labels, tests, and RTM use glossary terms
[x] Zero translation drift
[x] FEMA / state / acquisition terms N/A
[x] docs/ubiquitous-language.md covers in-scope terms

Strategic design
[x] Change stays inside named bounded contexts
[x] No type owned by two contexts without a published contract
[x] Intake ACL isolates Excel/CSV headers from domain scoring
[x] Downstream scoring consumes activity series plus subject id
[x] Cross-context workflow N/A: local single-process calculator

Tactical building blocks
[x] Existing Scoring value objects stay in Domain
[x] Intake, Comparison, Reporting, Presentation stay at Phase 0 depth
[x] Domain events N/A for this depth
[x] Repository interfaces N/A: no database

Layering
[x] Domain layer has zero UI / filesystem / network dependencies
[x] Application orchestrates commands
[x] Persistence lives in adapters
[x] Presentation does not score CDI itself
[x] Read models used for cohort table and PDF

Pragmatic scope
[x] Depth matches PROJECT_BOUNDARIES.md
[x] Requirement IDs map in RTM.md

Result: PASS
Reviewer: Cursor
Date: 2026-12-26
