// Purpose:         Run the Tauri build helper that embeds the desktop host.
// Requirement IDs: REQ-SURFACES
// Invariants:      The build stays offline after crates are fetched.
// Failure Modes:   A missing Tauri context fails the build. Runtime scoring is not performed here.
fn main() {
    // `tauri::generate_context!()` requires `frontendDist` to exist at compile time.
    // Create a placeholder so `cargo test` / `cargo clippy` work before `npm run build`.
    let dist = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../dist");
    if !dist.join("index.html").exists() {
        if std::fs::create_dir_all(&dist).is_err() {
            panic!("create dist placeholder directory");
        }
        if std::fs::write(
            dist.join("index.html"),
            "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>CDI Calculator</title></head><body>frontend not built</body></html>",
        )
        .is_err()
        {
            panic!("write dist placeholder");
        }
    }
    tauri_build::build();
}
