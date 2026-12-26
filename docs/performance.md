# Performance

Phase 3 profile for CDI Calculator V5. Unmeasured code was not optimized.

## Sample CLI score

- Command: `target/release/cdi-cli --sample --json`
- Input: built-in 3-day sample, 72 hourly bins
- Sample CDI: 0.708
- Median wall time: 0.0026 s over 7 runs
- Peak RSS: 13032 KiB
- Environment: Linux 6.12.120+, x86_64, 4 CPUs, rustc 1.101.0 release profile (`lto = true`, `codegen-units = 1`, `opt-level = 3`)
- Date: 2026-12-26

The release CLI finished the sample JSON score in interactive time. No further tuning was applied.
