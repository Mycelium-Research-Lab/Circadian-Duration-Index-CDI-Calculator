// Purpose:         Write an uncompressed PDF of the report lines for offline export.
// Requirement IDs: REQ-PDF
// Invariants:      Normal report lines wrap on spaces. Extractable text stays testable.
// Failure Modes:   A zero wrap point advances by width so wrapping cannot stall.
//! Minimal uncompressed PDF writer so report text stays extractable in tests.

use super::ReportModel;

fn escape_pdf(text: &str) -> String {
    text.replace('\\', "\\\\").replace('(', "\\(").replace(')', "\\)")
}

fn wrap_line(text: &str, width: usize) -> Vec<String> {
    if width == 0 || text.len() <= width {
        return vec![text.to_string()];
    }
    let mut lines = Vec::new();
    let mut rest = text;
    while rest.len() > width {
        let mut split = rest[..width].rfind(' ').unwrap_or(width);
        if split == 0 {
            split = width;
        }
        lines.push(rest[..split].to_string());
        rest = rest[split..].trim_start();
    }
    if !rest.is_empty() {
        lines.push(rest.to_string());
    }
    lines
}

pub fn report_lines(model: &ReportModel) -> Vec<String> {
    let mut lines = vec![
        model.title.clone(),
        "Circadian Duration Index (CDI) Calculator".into(),
        "Tool created by Joey Taylor | Methodology by Dr. Melissa E. Richardson PhD".into(),
    ];
    if model.cohort_cover {
        lines.push("Cohort cover page".into());
        lines.push(format!("Scored subjects: {}", model.subjects.len()));
    }
    lines.push(model.methods_note.clone());
    if let Some(note) = &model.baseline_note {
        lines.push(note.clone());
    }
    if !model.skipped.is_empty() {
        let skipped = model
            .skipped
            .iter()
            .map(|s| format!("{} ({})", s.subject_id, s.reason))
            .collect::<Vec<_>>()
            .join(", ");
        lines.push(format!("Skipped subjects: {skipped}"));
    }
    for subject in &model.subjects {
        lines.push(format!("Subject {}", subject.subject_id));
        lines.push(format!("CDI {:.6}", subject.cdi));
        lines.push(format!("Period {:.1} h", subject.period_hours));
        lines.push(format!("Consolidation {}", subject.consolidation));
        lines.push(subject.ml_summary.clone());
    }
    lines
}

pub fn render_pdf(model: &ReportModel) -> Vec<u8> {
    let mut content = String::from("BT /F1 11 Tf 50 760 Td 14 TL\n");
    for line in report_lines(model) {
        for wrapped in wrap_line(&line, 96) {
            content.push_str(&format!("({}) '\n", escape_pdf(&wrapped)));
        }
    }
    content.push_str("ET\n");
    let stream = content.as_bytes();
    let mut objects = Vec::new();
    objects.push("<< /Type /Catalog /Pages 2 0 R >>".to_string());
    objects.push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>".to_string());
    objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>".to_string());
    objects.push(format!("<< /Length {} >>\nstream\n{}endstream", stream.len(), content));
    objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>".to_string());

    let mut out = String::from("%PDF-1.4\n");
    let mut offsets = Vec::new();
    for (i, obj) in objects.iter().enumerate() {
        offsets.push(out.len());
        out.push_str(&format!("{} 0 obj\n{}\nendobj\n", i + 1, obj));
    }
    let xref = out.len();
    out.push_str(&format!("xref\n0 {}\n0000000000 65535 f \n", objects.len() + 1));
    for offset in offsets {
        out.push_str(&format!("{offset:010} 00000 n \n"));
    }
    out.push_str(&format!(
        "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{}\n%%EOF\n",
        objects.len() + 1,
        xref
    ));
    out.into_bytes()
}
