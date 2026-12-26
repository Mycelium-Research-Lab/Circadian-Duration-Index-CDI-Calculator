# RTM.md

Requirements Traceability Matrix for CDI Calculator V5.

| ID | Requirement | Module | Test |
| --- | --- | --- | --- |
| REQ-GOLDEN | v4 bit-identical CDI, period, ML, CSV/manual workflow | crates/cdi-core domain, ml, application | crates/cdi-core/tests/golden_lock.rs until tests move, then tests/unit/golden_lock.rs |
| REQ-EXCEL | Excel single and cohort import | crates/cdi-core/src/intake | tests/unit/intake_excel.rs |
| REQ-BASELINE | stored baseline compare | crates/cdi-core/src/baseline | tests/unit/baseline.rs |
| REQ-COHORT | cohort table and drill-in | crates/cdi-core/src/cohort | tests/integration/cohort.rs |
| REQ-PDF | PDF lab report | crates/cdi-core/src/report | tests/integration/pdf.rs |
| REQ-SURFACES | Pages, Tauri, CLI | adapters | tests/integration/surfaces.rs |
| REQ-README | thresholds and format examples | README.md | README review |
| REQ-GPL | GPL-3.0 exception | LICENSE, deny.toml | cargo deny |
