# Ubiquitous language

Glossary for the Circadian Duration Index (CDI) Calculator. Types, APIs, CLI flags, UI labels, schemas, and `RTM.md` use these words with no synonym drift.

| Term | Definition |
| --- | --- |
| Subject | One animal or person whose recording is scored. UI labels say subject. There is no Animal/Human toggle. |
| Recording | The activity file or paste that belongs to one subject. |
| Activity series | The ordered numeric activity bins parsed from manual text, CSV, or Excel. Domain type: `ActivitySeries`. |
| CDI | Circadian Duration Index. Fraction of the circadian cycle that holds 95 percent of filtered activity. Lower means stronger consolidation. |
| Consolidation | CDI label from typed Strong and Moderate thresholds: Strong, Moderate, or Weak/Absent. |
| Strong | Consolidation when CDI is at or below the Strong threshold. App default 0.33. |
| Moderate | Consolidation when CDI is above Strong and at or below the Moderate threshold. App default 0.66. |
| Weak/Absent | Consolidation when CDI is above the Moderate threshold. |
| Baseline | One stored control result plus settings, schema version `"1"`. |
| Drift | Comparison flag when absolute CDI delta is at least 0.001, consolidation labels differ, or absolute period delta is at least 0.1 hours. ML values do not set this flag. |
| Settings mismatch | Separate comparison flag when any stored baseline setting differs from the current run. |
| Cohort | A batch of subjects scored with the same thresholds and settings. |
| Skip list | Subject ids that were bad, empty, unscoreable, or later duplicates. |
| Layout hint | Explicit Excel parse mode: `single`, `cohort-sheets`, `cohort-id-long`, or `cohort-id-wide`. |
| Single-recording workbook | `.xlsx` or `.xls` whose first sheet is one subject, ClockLab `day 1` / `day 2` / `day 3` or two-column `time` plus `activity`. |
| Cohort workbook | Excel file that yields more than one subject by sheet, id-column long form, or wide form. |
| Intake | Anti-corruption parsers that map CSV, manual, and Excel layouts into an activity series plus subject id. |
| Report | PDF or CSV built from the same result model as the on-screen score. |
