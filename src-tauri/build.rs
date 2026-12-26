// Purpose:         build.rs for CDI Calculator V5.
// Requirement IDs: REQ-SURFACES
// Invariants:      Keep v4 CDI math and glossary labels. No network at runtime.
// Failure Modes:   Invalid input fails closed or leaves prior state. Parsers do not panic.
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
