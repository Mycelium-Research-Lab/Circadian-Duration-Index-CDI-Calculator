# TREE.md
Generated: 2026-12-26T21:23:43.138Z
Commit: 03290a0
Refactor trigger: source files > 500 lines flagged OVERSIZE

Top-level roles:
- crates/        Rust engine, CLI, and WASM adapter
- src/           React UI
- src-tauri/     Windows Tauri adapter
- tests/         golden fixtures plus unit, integration, and edge suites
- proofs/        Tier 1 note; Kani and Verus out of scope
- docs/          architecture, threat model, security, glossary
- scripts/       TREE.md generator and WASM build
- demos/         feature and usage motion artifacts
- sbom/          CycloneDX / SPDX SBOM output
- ml/            Python training scaffold, not the scoring engine

TREE.md itself is omitted from the file table so the generator is stable.

| Path | Bytes | Lines | Flag |
| --- | ---: | ---: | --- |
| .github/workflows/build-windows-exe.yml | 3846 | 115 |  |
| .github/workflows/deploy-pages.yml | 1375 | 65 |  |
| .gitignore | 270 | 28 |  |
| Cargo.lock | 97175 | 4026 |  |
| Cargo.toml | 589 | 28 |  |
| CHANGELOG.md | 15107 | 333 |  |
| crates/cdi-cli/Cargo.toml | 398 | 17 |  |
| crates/cdi-cli/src/main.rs | 2032 | 70 |  |
| crates/cdi-core/Cargo.toml | 490 | 22 |  |
| crates/cdi-core/README.md | 497 | 9 |  |
| crates/cdi-core/src/application/csv.rs | 3542 | 126 |  |
| crates/cdi-core/src/application/mod.rs | 368 | 10 |  |
| crates/cdi-core/src/application/service.rs | 9806 | 292 |  |
| crates/cdi-core/src/domain/activity_start.rs | 1267 | 40 |  |
| crates/cdi-core/src/domain/autocorrelation.rs | 4923 | 148 |  |
| crates/cdi-core/src/domain/cdi.rs | 8084 | 273 |  |
| crates/cdi-core/src/domain/constants.rs | 1008 | 24 |  |
| crates/cdi-core/src/domain/detection.rs | 3371 | 90 |  |
| crates/cdi-core/src/domain/error.rs | 1391 | 36 |  |
| crates/cdi-core/src/domain/filtering.rs | 1577 | 52 |  |
| crates/cdi-core/src/domain/js_math.rs | 828 | 36 |  |
| crates/cdi-core/src/domain/mod.rs | 1803 | 41 |  |
| crates/cdi-core/src/domain/multi_day.rs | 2377 | 75 |  |
| crates/cdi-core/src/domain/phase_shift.rs | 1335 | 39 |  |
| crates/cdi-core/src/domain/value_objects.rs | 4792 | 180 |  |
| crates/cdi-core/src/lib.rs | 1581 | 29 |  |
| crates/cdi-core/src/ml/analyze.rs | 6077 | 191 |  |
| crates/cdi-core/src/ml/artifact.rs | 10494 | 348 |  |
| crates/cdi-core/src/ml/clustering.rs | 10409 | 336 |  |
| crates/cdi-core/src/ml/features.rs | 17166 | 536 | OVERSIZE |
| crates/cdi-core/src/ml/longitudinal.rs | 7447 | 247 |  |
| crates/cdi-core/src/ml/mod.rs | 1296 | 28 |  |
| crates/cdi-core/src/ml/pattern.rs | 8567 | 242 |  |
| crates/cdi-core/src/ml/prng.rs | 692 | 26 |  |
| crates/cdi-core/src/ml/stats.rs | 3319 | 132 |  |
| crates/cdi-core/src/ml/supervised.rs | 14925 | 398 |  |
| crates/cdi-core/tests/domain.rs | 7405 | 231 |  |
| crates/cdi-core/tests/golden_lock.rs | 4899 | 138 |  |
| crates/cdi-core/tests/ml.rs | 14056 | 414 |  |
| crates/cdi-wasm/Cargo.toml | 406 | 17 |  |
| crates/cdi-wasm/src/lib.rs | 2281 | 58 |  |
| DECISIONS.md | 1837 | 42 |  |
| demos/.gitkeep | 0 | 0 |  |
| docs/architecture.md | 2574 | 56 |  |
| docs/archive/ELECTRON_BUILD.md | 5804 | 240 |  |
| docs/archive/electron.js | 3814 | 148 |  |
| docs/archive/OFFLINE_EXECUTABLE_GUIDE.md | 7917 | 294 |  |
| docs/Circadian-Duration-Index-CDI-Paper.pdf | 666476 | binary |  |
| docs/security.md | 985 | 29 |  |
| docs/threat-model.md | 1470 | 32 |  |
| docs/ubiquitous-language.md | 2179 | 24 |  |
| index.html | 808 | 20 |  |
| LICENSE | 1716 | 42 |  |
| ml/feature_schema.json | 630 | 25 |  |
| ml/README.md | 2827 | 60 |  |
| ml/requirements.txt | 42 | 3 |  |
| ml/train_classifier.py | 7889 | 218 |  |
| package-lock.json | 147585 | 4466 |  |
| package.json | 1087 | 39 |  |
| PROJECT_BOUNDARIES.md | 7766 | 184 |  |
| proofs/README.md | 71 | 3 |  |
| public/.nojekyll | 0 | 0 |  |
| public/favicon.ico | 82969 | binary |  |
| public/icon.png | 279337 | binary |  |
| README.md | 21358 | 351 |  |
| RELEASE_NOTES_v3.1.1.md | 6796 | 239 |  |
| RTM.md | 944 | 14 |  |
| RUNBOOK.md | 747 | 31 |  |
| rust-toolchain.toml | 104 | 4 |  |
| rustfmt.toml | 33 | 2 |  |
| sbom/.gitkeep | 0 | 0 |  |
| scripts/build-wasm.mjs | 1561 | 45 |  |
| scripts/check-tree.mjs | 967 | 26 |  |
| scripts/generate-tree.mjs | 3499 | 115 |  |
| src-tauri/.gitignore | 44 | 4 |  |
| src-tauri/app-icon.png | 876345 | binary |  |
| src-tauri/build.rs | 685 | 14 |  |
| src-tauri/capabilities/default.json | 428 | 14 |  |
| src-tauri/Cargo.toml | 694 | 27 |  |
| src-tauri/icons/128x128.png | 19060 | binary |  |
| src-tauri/icons/128x128@2x.png | 66803 | binary |  |
| src-tauri/icons/32x32.png | 2321 | binary |  |
| src-tauri/icons/64x64.png | 6427 | binary |  |
| src-tauri/icons/android/mipmap-anydpi-v26/ic_launcher.xml | 261 | 5 |  |
| src-tauri/icons/android/mipmap-hdpi/ic_launcher_foreground.png | 28034 | binary |  |
| src-tauri/icons/android/mipmap-hdpi/ic_launcher_round.png | 6387 | binary |  |
| src-tauri/icons/android/mipmap-hdpi/ic_launcher.png | 6424 | binary |  |
| src-tauri/icons/android/mipmap-mdpi/ic_launcher_foreground.png | 14418 | binary |  |
| src-tauri/icons/android/mipmap-mdpi/ic_launcher_round.png | 3571 | binary |  |
| src-tauri/icons/android/mipmap-mdpi/ic_launcher.png | 3547 | binary |  |
| src-tauri/icons/android/mipmap-xhdpi/ic_launcher_foreground.png | 48029 | binary |  |
| src-tauri/icons/android/mipmap-xhdpi/ic_launcher_round.png | 9904 | binary |  |
| src-tauri/icons/android/mipmap-xhdpi/ic_launcher.png | 9961 | binary |  |
| src-tauri/icons/android/mipmap-xxhdpi/ic_launcher_foreground.png | 106174 | binary |  |
| src-tauri/icons/android/mipmap-xxhdpi/ic_launcher_round.png | 19146 | binary |  |
| src-tauri/icons/android/mipmap-xxhdpi/ic_launcher.png | 19211 | binary |  |
| src-tauri/icons/android/mipmap-xxxhdpi/ic_launcher_foreground.png | 184223 | binary |  |
| src-tauri/icons/android/mipmap-xxxhdpi/ic_launcher_round.png | 31189 | binary |  |
| src-tauri/icons/android/mipmap-xxxhdpi/ic_launcher.png | 31721 | binary |  |
| src-tauri/icons/android/values/ic_launcher_background.xml | 118 | 4 |  |
| src-tauri/icons/icon.icns | 1475354 | binary |  |
| src-tauri/icons/icon.ico | 82969 | binary |  |
| src-tauri/icons/icon.png | 254693 | binary |  |
| src-tauri/icons/ios/AppIcon-20x20@1x.png | 1168 | binary |  |
| src-tauri/icons/ios/AppIcon-20x20@2x-1.png | 3120 | binary |  |
| src-tauri/icons/ios/AppIcon-20x20@2x.png | 3120 | binary |  |
| src-tauri/icons/ios/AppIcon-20x20@3x.png | 5571 | binary |  |
| src-tauri/icons/ios/AppIcon-29x29@1x.png | 1934 | binary |  |
| src-tauri/icons/ios/AppIcon-29x29@2x-1.png | 5317 | binary |  |
| src-tauri/icons/ios/AppIcon-29x29@2x.png | 5317 | binary |  |
| src-tauri/icons/ios/AppIcon-29x29@3x.png | 9886 | binary |  |
| src-tauri/icons/ios/AppIcon-40x40@1x.png | 3120 | binary |  |
| src-tauri/icons/ios/AppIcon-40x40@2x-1.png | 8599 | binary |  |
| src-tauri/icons/ios/AppIcon-40x40@2x.png | 8599 | binary |  |
| src-tauri/icons/ios/AppIcon-40x40@3x.png | 16383 | binary |  |
| src-tauri/icons/ios/AppIcon-512@2x.png | 799283 | binary |  |
| src-tauri/icons/ios/AppIcon-60x60@2x.png | 16383 | binary |  |
| src-tauri/icons/ios/AppIcon-60x60@3x.png | 33056 | binary |  |
| src-tauri/icons/ios/AppIcon-76x76@1x.png | 8000 | binary |  |
| src-tauri/icons/ios/AppIcon-76x76@2x.png | 24400 | binary |  |
| src-tauri/icons/ios/AppIcon-83.5x83.5@2x.png | 28703 | binary |  |
| src-tauri/icons/Square107x107Logo.png | 14252 | binary |  |
| src-tauri/icons/Square142x142Logo.png | 22511 | binary |  |
| src-tauri/icons/Square150x150Logo.png | 24586 | binary |  |
| src-tauri/icons/Square284x284Logo.png | 81727 | binary |  |
| src-tauri/icons/Square30x30Logo.png | 2113 | binary |  |
| src-tauri/icons/Square310x310Logo.png | 97640 | binary |  |
| src-tauri/icons/Square44x44Logo.png | 3679 | binary |  |
| src-tauri/icons/Square71x71Logo.png | 7386 | binary |  |
| src-tauri/icons/Square89x89Logo.png | 10486 | binary |  |
| src-tauri/icons/StoreLogo.png | 4514 | binary |  |
| src-tauri/src/lib.rs | 1898 | 59 |  |
| src-tauri/src/main.rs | 113 | 5 |  |
| src-tauri/tauri.conf.json | 2021 | 67 |  |
| src/App.jsx | 49204 | 981 | OVERSIZE |
| src/App.test.jsx | 9450 | 223 |  |
| src/assets/cdi-mark.png | 71689 | binary |  |
| src/charts.jsx | 16090 | 429 |  |
| src/charts.test.jsx | 3447 | 95 |  |
| src/engine/index.js | 2413 | 84 |  |
| src/icons.jsx | 5296 | 156 |  |
| src/main.jsx | 541 | 17 |  |
| src/sample.js | 241 | 25 |  |
| src/styles/app.css | 772 | 30 |  |
| src/styles/mycelium.css | 25154 | 544 |  |
| src/wasm/.gitkeep | 0 | 0 |  |
| tests/golden/manual-v4.json | 78847 | 2929 |  |
| tests/golden/paper-48-v4.json | 85 | 5 |  |
| tests/golden/period-v4.json | 195 | 10 |  |
| tests/golden/phase-shift-v4.json | 79158 | 2977 |  |
| tests/golden/README.md | 261 | 5 |  |
| tests/golden/sample-v4.json | 79091 | 2929 |  |
| tests/golden/sample.csv | 211 | 25 |  |
| vite.config.js | 758 | 28 |  |
