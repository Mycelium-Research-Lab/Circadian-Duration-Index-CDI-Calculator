# Circadian Duration Index (CDI) Calculator

Compute Circadian Duration Index (CDI) from locomotor activity recordings. **v5.0.0** runs entirely on your computer. Nothing is sent to a server.

Created by **Joey Taylor**. Methodology by **Dr. Melissa E. Richardson PhD**.

The calculator scores how consolidated an animal's daily activity is. A lower CDI means stronger consolidation (activity packed into a smaller fraction of the day). Upload ClockLab-style activity counts, review the 24-hour profile and 95% activity window, and optionally explore non-24h (free-running) period, phase-shift alignment, and offline pattern analysis.

---

## How to Use

### 1. Use Online (No Download)

Open the live app: **[https://mycelium-research-lab.github.io/Circadian-Duration-Index-CDI-Calculator/](https://mycelium-research-lab.github.io/Circadian-Duration-Index-CDI-Calculator/)**

Works in your browser. Once the page has loaded, you can keep using it offline. Your data never leaves your computer.

### 2. Download for Windows (`.exe`)

Get the latest release: **[https://github.com/Mycelium-Research-Lab/Circadian-Duration-Index-CDI-Calculator/releases/latest](https://github.com/Mycelium-Research-Lab/Circadian-Duration-Index-CDI-Calculator/releases/latest)**

Two files are attached:

- **`cdi-calculator.exe`**: portable single file. Download and double-click. No installer.
- **`CDI Calculator_5.0.0_x64-setup.exe`**: Windows installer (NSIS). Use this if you want a Start Menu shortcut and an uninstaller.

Both are self-contained and offline-ready.

---

## Research Paper & Supplemental Data

Supplemental methodology and reference material for this calculator:

- [Circadian Duration Index (CDI): A Computational Framework for Quantifying Circadian Rhythm Consolidation in Behavioral Data](docs/Circadian-Duration-Index-CDI-Paper.pdf) (Nov 12, 2025)

Cite Richardson, M.E.S., et al. (2023). *Scientific Reports* 13:14423. https://doi.org/10.1038/s41598-023-41029-0

Technical support: joey.taylor.exe@gmail.com. Research support: mrichardson@oakwood.edu

---

## Features Explained

This section describes every control and result in the **v5.0.0** calculator, in the order you meet them. The engine is the same in the browser (WebAssembly), the Windows app, and the CLI. CDI math, period detection, and ML stay bit-identical to v4.0.1 on the animal golden path.

### Privacy and offline operation

The calculator never uploads your recordings. Math and machine learning run locally in Rust (the Windows `.exe` talks to a local engine; the web app uses the same engine compiled to WebAssembly). After the page or app has loaded, you can work without a network. Data stays on your computer.

The header chip reads **OFFLINE-READY**. The environment strip reads **RESEARCH WORKBENCH · OFFLINE-READY · LOCAL RUST ENGINE**.

### File upload and supported data formats

Two input tabs sit in the sidebar:

- **Manual Input**: paste a list of activity counts (commas, spaces, tabs, and line breaks).
- **CSV Upload**: click to choose a file, or paste table text. The file picker accepts **`.csv`**, **`.txt`**, **`.xlsx`**, and **`.xls`**.
- **Cohort**: choose a cohort workbook or several recording files. Every subject is scored with the same thresholds.

### Input format examples

These three examples are the same recording: the built-in 3-day hourly sample, 24 counts per day, 72 counts in all. Paste or upload any one of them. Each copy is detected as 3 days at 60 min and scores about **CDI 0.708 (Weak)**.

Manual paste lists the counts in time order: all of day 1, then day 2, then day 3. The line breaks below are optional. ClockLab stores the same counts as three day columns. The parser joins day 1, then day 2, then day 3. Two-column CSV writes that joined list as time bins 0 through 71.

Excel workbooks use the same headers on the first row.

1. Manual paste:

```text
45 65 56 56 54 32 32 56 43 67 54 33 45 33 23 3 4 5 1 2 3 67 78 65
35 65 35 24 54 24 15 45 43 67 35 33 35 6 6 3 4 5 1 2 3 56 78 65
24 24 35 14 35 24 35 45 43 35 35 35 35 6 6 3 4 5 1 2 3 56 78 65
```

2. ClockLab CSV or TXT (`day 1`, `day 2`, `day 3`):

```text
day 1,day 2,day 3
45,35,24
65,65,24
56,35,35
56,24,14
54,54,35
32,24,24
32,15,35
56,45,45
43,43,43
67,67,35
54,35,35
33,33,35
45,35,35
33,6,6
23,6,6
3,3,3
4,4,4
5,5,5
1,1,1
2,2,2
3,3,3
67,56,56
78,78,78
65,65,65
```

3. Two-column CSV (`time`, `activity`):

```text
time,activity
0,45
1,65
2,56
3,56
4,54
5,32
6,32
7,56
8,43
9,67
10,54
11,33
12,45
13,33
14,23
15,3
16,4
17,5
18,1
19,2
20,3
21,67
22,78
23,65
24,35
25,65
26,35
27,24
28,54
29,24
30,15
31,45
32,43
33,67
34,35
35,33
36,35
37,6
38,6
39,3
40,4
41,5
42,1
43,2
44,3
45,56
46,78
47,65
48,24
49,24
50,35
51,14
52,35
53,24
54,35
55,45
56,43
57,35
58,35
59,35
60,35
61,6
62,6
63,3
64,4
65,5
66,1
67,2
68,3
69,56
70,78
71,65
```

4. Single-recording Excel ClockLab: first sheet headers `day 1`, `day 2`, `day 3`.
5. Single-recording Excel two-column: first sheet headers `time`, `activity`.
6. Cohort sheets: one subject per sheet. The sheet name is the subject id. Each sheet uses a single-recording layout.
7. Cohort long form: headers `subject_id`, `time`, `activity`. Repeating ids group into one subject.
8. Cohort wide subjects: header `time` plus two or more subject columns.
9. Cohort wide days: headers `subject_id`, `day 1`, `day 2`, `day 3`.
10. Baseline JSON: `schemaVersion` must be `"1"`. Any other schema is rejected. Scoring still runs.

The parser understands two table layouts:

1. A ClockLab-style multi-day table whose header includes **day 1**, **day 2**, and **day 3** (tabs or commas). The words must include the space: `day 1`, not `day1`. Columns are concatenated in order.
2. A two-column table: time bin, then activity. Duplicate time bins are averaged.

Click **Sample** to load this same 3-day hourly table. It scores about **CDI 0.708 (Weak)** with default settings.

Click **Calculate CDI** after you paste or upload. The app also loads the sample once on first open so the charts are not empty.

**Set Baseline** re-runs the calculation and stores one control result plus settings. Later scores compare against that baseline. Drift is flagged when absolute CDI delta is at least 0.001, consolidation labels differ, or absolute period delta is at least 0.1 hours. ML values are stored and shown. They do not set the drift flag.

The engine auto-detects:

- Time resolution: **15, 30, 45, or 60** minute bins
- Number of days: **1-14**
- Single-day vs multi-day (multi-day recordings are averaged across days unless phase shift is on; see below)

Pills in the sidebar show the detected resolution, day count, and whether the profile is averaged.

### Core CDI calculation

CDI answers: *what fraction of the circadian cycle is needed to capture 95% of the animal's activity?*

Steps the engine always runs:

1. **Bottom 5% filter**: the quietest bins (bottom 5% of counts) are treated as noise and set to zero so cage noise does not inflate the window.
2. **Circular 95% window**: starting at every possible hour, it finds the shortest stretch of consecutive bins (wrapping around midnight) that still contains **95%** of the remaining activity.
3. **CDI score** = (bins in that window) / (bins in the full period). Range 0-1. **Lower is stronger consolidation.**
4. **Onset hour** is the start of that 95% window. **Time to 95% activity** is the window length in hours. **Filtered total activity** is the sum after the bottom 5% filter.

The **CDI Results** tab shows four summary numbers: CDI Score, Time to 95% Activity, Activity Onset and 95% Range, and Filtered Total Activity.

**CDI Interpretation** (sidebar) maps the score to Strong / Moderate / Weak using editable cutoffs:

| Label | Default | Meaning |
| --- | --- | --- |
| **Strong** | CDI at or below **0.33** | Activity is tightly packed |
| **Moderate** | CDI at or below **0.66** | In between |
| **Weak** | above the moderate cutoff | Activity is spread out (the UI shortens the engine's "Weak/Absent" label to **Weak**) |

You can type new Strong and Moderate values (0.0001-1.0000, at most 4 decimals). Weak is derived (just above Moderate). The rule is always `0 < strong < moderate <= 1`. There is no Animal/Human toggle. Type the cutoffs your protocol uses.

| Protocol | Strong | Moderate | Notes |
| --- | --- | --- | --- |
| Mouse (app default) | 0.33 | 0.66 | Matches the published animal method and v4.0.1 defaults |
| Estimated human | 0.75* | 0.83* | Starting estimates only. Asterisk means the lab must confirm on its own recordings. The app does not switch these in automatically |

Use **Reset defaults** on the ML tab to restore 0.33 / 0.66, or apply suggested values from clustering (see Machine Learning).

A worked example from the method (48 bins at 30 minutes, 16-bin active bout): CDI = 16/48 = **0.333**.

### Circadian settings

Two checkboxes sit under Data Input. Each has a pressable **(i)** button. Click **(i)** to open a short explanation. Click it again, click outside, or press Escape to close. Opening one panel closes the other. The **(i)** button does not toggle the checkbox.

#### Auto non-24h circadian period

Default: **ON**.

When ON, the calculator runs ClockLab-style **autocorrelation** across the recording and looks for a circadian period (tau, written τ) between **20 and 28 hours**.

- It **applies** that detected period only when confidence is high: correlation **r >= 0.70** and at least **3 days** of data.
- Otherwise it falls back to **24.0 h**.
- When OFF, the calculation is **locked to 24.0 h**.

Use ON for free-running or non-24h recordings. Use OFF when you want a strict 24-hour clock.

With the setting ON you can still press **Manual override** and type a period from 20-28 h (0.1 h steps). **Use auto** returns to automatic detection. The **Detected Period** card shows the peak the detector found, a high/medium/low note from the correlation, and whether the run is using auto-applied tau, the 24.0 h default, a lock, or your manual value.

#### Enable phase shift per day

Default: **OFF**, unless auto-enable kicks in (below).

Free-running animals in constant conditions (for example DD, constant darkness) often have a period a little shorter or longer than 24 hours, so the active phase drifts earlier or later each day. If you average those days as-is, the consolidated window smears.

When this setting is on, each day is rotated by the daily drift **Δφ = τ - 24 h** before the 24-hour profile is built, so the activity bout stays lined up.

It **auto-enables** when high-confidence non-24h period detection applies (same rule: r >= 0.70, at least 3 days, and tau is not 24 h). You can always turn it on or off yourself. After you touch the checkbox, the app stops overwriting your choice.

A sub-option, **Auto-calculate from period (Δφ = τ - 24h)**, is on by default whenever phase shift is on. Leave it on unless you have a reason to stop using tau to size the daily shift.

### Interactive charts and UI

Three tabs: **CDI Results**, **ML & Pattern Analysis**, and **Cohort**.

**24-Hour Activity Distribution** (bar chart):

- Bars **inside** the 95% window vs **outside**
- Dashed **Onset** marker at the start of the window
- Hover any hour (or its column) for a tooltip: clock time (for example `22:00`), average activity count, percent of daily total, Inside or Outside 95% window, and an onset note when you are on the onset hour
- The highlighted bar follows the pointer. The tooltip stays on screen at the left and right edges. It disappears when the pointer leaves the chart.

**Cumulative Activity (95% Threshold)** (line chart):

- Running percent of total activity by hour, plus a **95%** guide line
- Hover for hour, cumulative percent, and whether that bin has **Reached** or is still **Below** the 95% threshold
- A light vertical guide marks the hovered hour

**Theme**: **Daylight Technical** (default, light) or **Command Dark** (dark slate with cyan accents). The choice is saved in the browser. Charts redraw immediately when you switch themes.

**Print** opens the browser or desktop print dialog.

**Export report** (environment strip and results header) downloads `cdi_report.json`: version, timestamp, CDI result, resolution, day count, period, detected period, thresholds, and a compact ML summary (features, pattern, longitudinal, clustering, artifact counts). This file is built in the page. It is not sent anywhere.

**Export PDF** downloads a lab report with CDI, period, consolidation, ML summary, baseline comparison when one is stored, a methods note, and a cohort cover page when a cohort was scored.

The footer shows **v5.0.0** and whether you are on **Tauri v2** (Windows app) or **browser WASM**.

---

## Machine Learning Features

Open the **ML & Pattern Analysis** tab after you calculate. Every module below runs **offline** in the same local Rust engine. Nothing is sent to a cloud model. A fixed seed (**42**) keeps the unsupervised steps reproducible.

These tools help you *describe* a recording (shape, day-to-day change, suspicious bins, suggested cutoffs). They are **not a clinical diagnosis**. The tab subtitle says so, and the pattern card repeats it.

Artifact detection is **off by default**, so classic CDI is unchanged until you turn that switch on. The other ML summaries are computed whenever you calculate, using the current series.

### Circadian Rhythm Features

A table of **10 numbers** (feature schema **v1.0**). The same columns are written when you **Export CSV** or **Export JSON** (`cdi_features.csv` / `cdi_features.json`). Those files are what a lab would label and feed to the optional Python trainer (see the end of this section).

The table header says **RAW SERIES** or **CLEANED SERIES** depending on whether artifact detection is on.

| Feature | What it is, in plain language | How to read it |
| --- | --- | --- |
| **cdi** | The main consolidation score | 0-1. Lower means activity is packed into fewer hours. |
| **acrophaseHours** | The "center of mass" of activity around the clock | Shown as a clock time. Night-active animals often land late evening to early morning. |
| **resultantLengthR** | How tightly activity clusters around that center | 0-1. Higher means a clearer preferred phase. Low values look washed out. |
| **interdailyStability** | How similar one day is to the next | Multi-day only. Blank on a single day. Higher means a more stable daily routine. |
| **intradailyVariability** | How chopped-up activity is *within* a day | Higher means more fragmentation (many starts and stops). |
| **bimodalityScore** | Whether there are two comparable activity bouts about 6 or more hours apart | 0-1. High plus two peaks suggests a two-bout (bimodal) day. |
| **peakCount** | How many distinct activity peaks sit in the cycle | An integer-like count of bouts. |
| **autocorrelationPeak** | Strength of the ClockLab-style period peak in the 20-28 h band | Higher *r* means a clearer recurrence. Auto-apply of tau still requires r >= 0.70 and 3 days. |
| **detectedPeriodHours** | Period (hours) at that autocorrelation peak | Compare with 24.0. Used when auto non-24h applies. |
| **lowActivityNoiseRatio** | Fraction of total counts removed by the bottom 5% filter | High values mean a lot of the recording was treated as quiet-bin noise. |

**Why a researcher uses this:** one screen of numbers that sit next to CDI, so you can tell *why* a score is strong or weak (timing, fragmentation, two bouts, noisy baseline) and export a consistent table across animals.

### Longitudinal Recovery / Disruption

Needs **at least 3 days**. Otherwise the card tells you to calculate a multi-day recording.

For each day the engine computes that day's CDI, then:

- Fits a straight-line **slope** (CDI per day)
- Runs a **CUSUM** check: a running total that alarms when daily CDI drifts up or down more than usual

The card shows:

- A trend badge: **recovery** (daily CDI going down, consolidation looking stronger), **disruption** (daily CDI going up, consolidation looking weaker), or a stable/in-between reading
- Slope in CDI/day plus a short sentence
- A small line chart of daily CDI against the default 0.33 / 0.66 guides
- Per-day CDI values

**Why a researcher uses this:** to see whether an intervention, recovery protocol, or disruption is moving consolidation over days, not only in the grand average.

### Artifact Flags (opt-in)

Switch **Detection** to **ON** only when you want the engine to hunt for bad bins *before* the bottom 5% filter. Default is **OFF**, and classic CDI is left unchanged.

When ON, two local methods mark suspicious bins:

- **MAD z**: how far a bin's count sits from the typical level (robust to outliers). Large positive z with a high neighbor gap is a **spike**. Large negative z is a **dropout**.
- **Isolation Forest**: a seeded, repeatable check for bins that do not fit the usual local pattern. Also used with flat stretches.

Kinds you may see: **spike** (sudden high count, for example a sensor burst), **dropout** (unexpected zeros in an active stretch), **stuck-sensor** (the same non-zero value repeating too long), or **anomaly**.

The card then shows:

- How many bins were flagged
- **Raw CDI** (before exclusions) vs **Cleaned CDI** (after exclusions) and the difference Δ
- **Exclude all flagged** or **Keep all bins**, plus a per-bin Exclude checkbox
- A table: bin index, day and time, kind, activity, MAD z, Isolation Forest score

Excluded bins are set to 0, then the usual bottom 5% filter and circular CDI run on that cleaned series. Isolation Forest uses seed **42**.

**Why a researcher uses this:** to inspect cage-change spikes or sensor dropouts and to see how much they move CDI, without changing the default paper-style score unless you opt in.

### Pattern Characterization

An unsupervised rule set assigns one of six labels from the feature table:

| Label | Everyday meaning |
| --- | --- |
| **Consolidated Nocturnal** | Activity is packed and centered in the night window |
| **Consolidated Diurnal** | Activity is packed and centered in the day window |
| **Bimodal** | Two comparable bouts, well separated around the clock |
| **Phase-Shifted** | Still rhythmic, but the peak sits away from the usual night/day cores (or the detected period is off 24 h by about 1 h or more) |
| **Fragmented** | Choppier within the day, or no stronger rule fit |
| **Arrhythmic** | Weak consolidation and a diffuse phase (or CDI in the weak range) |

The card shows the label, an **algorithmic confidence** percent, a short rationale list, and this disclaimer: the characterization is algorithmic, not a clinical diagnosis, and not validated against a labeled cohort unless you load a supervised model.

**Load Supervised Model JSON** (optional): if your lab trained a model with `ml/train_classifier.py` (or a matching JSON for random forest, gradient boosting, or logistic regression), choose that file here. Inference still runs locally in Rust. The pattern source then switches from unsupervised rules to the loaded model.

**Why a researcher uses this:** a consistent, inspectable first-pass label next to CDI, plus an optional path to a lab-trained classifier when you have coded animals.

### Adaptive Thresholds (k-means, k=3)

Needs **at least 3 days**. Each day becomes a small feature vector (CDI, resultant length, intradaily variability, bimodality, acrophase). **k-means** (k=3, seeded) groups days into Strong / Moderate / Weak clusters and suggests Strong and Moderate cutoffs that still obey `0 < strong < moderate <= 1`.

The card lists cluster size and mean CDI. **Apply Suggested Thresholds** writes those cutoffs into the interpretation card (and re-runs). **Reset defaults** returns to 0.33 / 0.66.

**Why a researcher uses this:** when a cohort's "strong" does not match the paper defaults, you can derive cutoffs from the days you actually recorded, then apply or discard them.

### Optional Python training scaffold (labs only)

The calculator **does not need Python**. Training is a separate, optional lab step.

Folder: [`ml/`](ml/). Script: [`ml/train_classifier.py`](ml/train_classifier.py).

Typical workflow:

1. Calculate recordings in the app and **Export CSV** or **Export JSON** from the ML tab (schema v1.0).
2. Add a `label` column using your codebook (the six names above are the suggested set).
3. Train on your own machine, for example:

```bash
python ml/train_classifier.py --input exported_features.csv --label-column label --model random_forest --folds 5 --output supervised_model.json
```

4. Load `supervised_model.json` in **Load Supervised Model JSON**.

The script can train **random forest** (default) or **gradient boosting**, with stratified k-fold scores stored on the JSON. The in-app loader also accepts a **logistic regression** JSON if you build those weights yourself. No Python runtime is shipped inside the Windows `.exe` or the web app. A supervised model is only as good as the labeled cohort you train it on.

---

<details>
<summary>For Developers: Build from Source &amp; Architecture</summary>

**v5.0.0** is a Rust-powered Tauri v2 desktop app with a Mycelium UI frontend. Circadian math and ML live in a pure Rust crate. No Python runtime and no network calls at calculation time.

**Prerequisites:** Rust stable (1.82+; Tauri v2 currently needs about 1.92), Node 22+, system WebView (WebView2 on Windows).

```bash
npm install
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings
npm test
npm run build          # Vite UI + WASM browser fallback
```

### Desktop (Tauri v2)

```bash
npm run tauri:dev      # or: cargo tauri dev
npm run tauri:build    # or: cargo tauri build
```

Windows bundles (Cargo workspace root `target/`): NSIS installer under `target/release/bundle/nsis/` and portable `target/release/cdi-calculator.exe`.

A Linux checkout can `cargo check -p cdi-core -p cdi-cli --target x86_64-pc-windows-gnu` when that rustup target is installed. Producing a real `.exe` still needs a Windows linker (MSVC on `windows-latest`, or MinGW/`cargo-xwin`). This repo's GitHub Actions workflow is the supported Windows binary path.

The Windows / desktop icon is the circadian ring artwork in `src-tauri/icons/` (source `src-tauri/app-icon.png`). To regenerate: `npx tauri icon src-tauri/app-icon.png -o src-tauri/icons`.

### Browser preview (WASM fallback)

```bash
npm run build
npm run preview        # http://localhost:4173
```

The UI calls Tauri `invoke` inside the `.exe` and the same `cdi-core` engine compiled to WASM in a normal browser. Both paths are local.

### CLI

```bash
cargo run -p cdi-cli -- --sample
cargo run -p cdi-cli -- --csv path/to/activity.csv
cargo run -p cdi-cli -- --xlsx path/to/recording.xlsx --json
cargo run -p cdi-cli -- --cohort path/to/cohort.xlsx --baseline baseline.json --pdf report.pdf
```

### Architecture (Domain-Driven Design)

```
crates/cdi-core/     Pure domain + offline ML (zero UI/Tauri deps)
crates/cdi-cli/      JSON CLI
crates/cdi-wasm/     wasm-bindgen wrapper for the browser fallback
src-tauri/           Tauri v2 host, typed IPC commands
src/                 Mycelium UI (Vite + React)
ml/                  Optional Python training scaffold (JSON schema v1.0)
```

**Domain value objects:** `CdiScore`, `CircadianPeriod` (20-28 h), `TimeResolution`, `ThresholdCalibration` (`0 < strong < moderate <= 1`), `ActivitySeries`.

**Circadian algorithms** match v3.3.0 / the CDI paper: bottom 5% filtering, circular CDI (Appendix A: 48 bins, 16-bin bout, `16/48 = 0.333`), non-24 h normalization, free-running phase shift `Δφ = τ - 24 h`, multi-day averaging and alignment, ClockLab-compatible autocorrelation.

**Offline ML** (deterministic, seeded, no Python at runtime): feature schema v1.0, MAD + Isolation Forest artifacts (opt-in, off by default), k-means++ (k=3) adaptive thresholds, CUSUM longitudinal tracking, unsupervised pattern labels, JSON Random Forest / Gradient Boosting / logistic regression loader compatible with `ml/train_classifier.py`.

GitHub Actions builds an NSIS installer and a standalone portable `cdi-calculator.exe` on every push to `main`, every `v*` tag, and on `workflow_dispatch`.

### Mycelium UI

Daylight Technical (default) and Command Dark. Dark Slate command deck with Orbital Cyan accents. IBM Plex Sans + Mono.

The **CDI Interpretation** card uses a fixed **4-column grid** so Strong / Moderate / Weak rows align (badge, operator, input, description).

Paste counts, upload CSV, or click **Sample** (3-day hourly table, CDI about 0.708 Weak). Auto-detects 15/30/45/60 min bins and 1-14 days.

</details>
