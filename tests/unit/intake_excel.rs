// Purpose:         Lock ClockLab, wide, long-form, and sheet-per-subject workbook intake.
// Requirement IDs: REQ-EXCEL, REQ-GOLDEN
// Invariants:      Single-mode workbooks score the first subject only when requested.
// Failure Modes:   A layout rejection or CDI mismatch fails the test.
use cdi_core::{analyze_activity, parse_activity_input, parse_workbook, AnalyzeRequest, ParseWorkbookRequest};
use rust_xlsxwriter::Workbook;

fn sample_rows() -> Vec<[f64; 3]> {
    vec![
        [45.0, 35.0, 24.0],
        [65.0, 65.0, 24.0],
        [56.0, 35.0, 35.0],
        [56.0, 24.0, 14.0],
        [54.0, 54.0, 35.0],
        [32.0, 24.0, 24.0],
        [32.0, 15.0, 35.0],
        [56.0, 45.0, 45.0],
        [43.0, 43.0, 43.0],
        [67.0, 67.0, 35.0],
        [54.0, 35.0, 35.0],
        [33.0, 33.0, 35.0],
        [45.0, 35.0, 35.0],
        [33.0, 6.0, 6.0],
        [23.0, 6.0, 6.0],
        [3.0, 3.0, 3.0],
        [4.0, 4.0, 4.0],
        [5.0, 5.0, 5.0],
        [1.0, 1.0, 1.0],
        [2.0, 2.0, 2.0],
        [3.0, 3.0, 3.0],
        [67.0, 56.0, 56.0],
        [78.0, 78.0, 78.0],
        [65.0, 65.0, 65.0],
    ]
}

fn clocklab_bytes() -> Vec<u8> {
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    sheet.write_string(0, 0, "Day 1").unwrap();
    sheet.write_string(0, 1, "Day 2").unwrap();
    sheet.write_string(0, 2, "Day 3").unwrap();
    for (i, row) in sample_rows().iter().enumerate() {
        let r = (i + 1) as u32;
        sheet.write_number(r, 0, row[0]).unwrap();
        sheet.write_number(r, 1, row[1]).unwrap();
        sheet.write_number(r, 2, row[2]).unwrap();
    }
    workbook.save_to_buffer().unwrap()
}

fn twocol_bytes() -> Vec<u8> {
    let parsed = parse_activity_input(cdi_core::application::csv_sample(), "csv").unwrap();
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    sheet.write_string(0, 0, "time").unwrap();
    sheet.write_string(0, 1, "activity").unwrap();
    for (i, value) in parsed.activity.iter().enumerate() {
        sheet.write_number((i + 1) as u32, 0, i as f64).unwrap();
        sheet.write_number((i + 1) as u32, 1, *value).unwrap();
    }
    workbook.save_to_buffer().unwrap()
}

fn score(activity: Vec<f64>) -> f64 {
    analyze_activity(AnalyzeRequest {
        activity: Some(activity),
        seed: Some(42),
        ..AnalyzeRequest::default()
    })
    .unwrap()
    .cdi
    .unwrap()
    .cdi
}

#[test]
fn clocklab_single_matches_csv_cdi() {
    let parsed = parse_workbook(ParseWorkbookRequest {
        bytes: clocklab_bytes(),
        hint: Some("single".into()),
        file_stem: Some("mouse-a".into()),
        cohort_mode: false,
    })
    .unwrap();
    assert_eq!(parsed.subjects.len(), 1);
    assert_eq!(parsed.subjects[0].subject_id, "mouse-a");
    let csv = parse_activity_input(
        "day 1\tday 2\tday 3\n45\t35\t24\n65\t65\t24\n56\t35\t35\n56\t24\t14\n54\t54\t35\n32\t24\t24\n32\t15\t35\n56\t45\t45\n43\t43\t43\n67\t67\t35\n54\t35\t35\n33\t33\t35\n45\t35\t35\n33\t6\t6\n23\t6\t6\n3\t3\t3\n4\t4\t4\n5\t5\t5\n1\t1\t1\n2\t2\t2\n3\t3\t3\n67\t56\t56\n78\t78\t78\n65\t65\t65",
        "csv",
    )
    .unwrap();
    assert!((score(parsed.subjects[0].activity.clone()) - score(csv.activity)).abs() < 1e-12);
}

#[test]
fn two_column_single_scores() {
    let parsed = parse_workbook(ParseWorkbookRequest {
        bytes: twocol_bytes(),
        hint: Some("single".into()),
        file_stem: Some("rec".into()),
        cohort_mode: false,
    })
    .unwrap();
    assert_eq!(parsed.subjects[0].activity.len(), 72);
}

#[test]
fn cohort_mode_rejects_single_workbook() {
    let err = parse_workbook(ParseWorkbookRequest {
        bytes: clocklab_bytes(),
        hint: None,
        file_stem: Some("solo".into()),
        cohort_mode: true,
    })
    .unwrap_err();
    assert!(err.to_string().contains("cohort mode rejected"));
}

#[test]
fn long_form_groups_repeating_subject_id() {
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    sheet.write_string(0, 0, "subject_id").unwrap();
    sheet.write_string(0, 1, "time").unwrap();
    sheet.write_string(0, 2, "activity").unwrap();
    let activity = parse_activity_input(
        "day 1\tday 2\tday 3\n45\t35\t24\n65\t65\t24\n56\t35\t35\n56\t24\t14\n54\t54\t35\n32\t24\t24\n32\t15\t35\n56\t45\t45\n43\t43\t43\n67\t67\t35\n54\t35\t35\n33\t33\t35\n45\t35\t35\n33\t6\t6\n23\t6\t6\n3\t3\t3\n4\t4\t4\n5\t5\t5\n1\t1\t1\n2\t2\t2\n3\t3\t3\n67\t56\t56\n78\t78\t78\n65\t65\t65",
        "csv",
    )
    .unwrap()
    .activity;
    let mut row = 1u32;
    for id in ["A", "B"] {
        for (i, value) in activity.iter().enumerate() {
            sheet.write_string(row, 0, id).unwrap();
            sheet.write_number(row, 1, i as f64).unwrap();
            sheet.write_number(row, 2, *value).unwrap();
            row += 1;
        }
    }
    let parsed = parse_workbook(ParseWorkbookRequest {
        bytes: workbook.save_to_buffer().unwrap(),
        hint: None,
        file_stem: None,
        cohort_mode: true,
    })
    .unwrap();
    assert_eq!(parsed.layout, "cohort-id-long");
    assert_eq!(parsed.subjects.len(), 2);
}

#[test]
fn sheets_layout_uses_sheet_names() {
    let mut workbook = Workbook::new();
    for name in ["S1", "S2"] {
        let sheet = workbook.add_worksheet();
        sheet.set_name(name).unwrap();
        sheet.write_string(0, 0, "Day 1").unwrap();
        sheet.write_string(0, 1, "Day 2").unwrap();
        sheet.write_string(0, 2, "Day 3").unwrap();
        for (i, row) in sample_rows().iter().enumerate() {
            let r = (i + 1) as u32;
            sheet.write_number(r, 0, row[0]).unwrap();
            sheet.write_number(r, 1, row[1]).unwrap();
            sheet.write_number(r, 2, row[2]).unwrap();
        }
    }
    let parsed = parse_workbook(ParseWorkbookRequest {
        bytes: workbook.save_to_buffer().unwrap(),
        hint: None,
        file_stem: None,
        cohort_mode: true,
    })
    .unwrap();
    assert_eq!(parsed.layout, "cohort-sheets");
    assert_eq!(parsed.subjects[0].subject_id, "S1");
}

#[test]
fn wide_subject_columns_and_day_columns() {
    let activity = parse_activity_input(
        "day 1\tday 2\tday 3\n45\t35\t24\n65\t65\t24\n56\t35\t35\n56\t24\t14\n54\t54\t35\n32\t24\t24\n32\t15\t35\n56\t45\t45\n43\t43\t43\n67\t67\t35\n54\t35\t35\n33\t33\t35\n45\t35\t35\n33\t6\t6\n23\t6\t6\n3\t3\t3\n4\t4\t4\n5\t5\t5\n1\t1\t1\n2\t2\t2\n3\t3\t3\n67\t56\t56\n78\t78\t78\n65\t65\t65",
        "csv",
    )
    .unwrap()
    .activity;
    let mut wide = Workbook::new();
    let sheet = wide.add_worksheet();
    sheet.write_string(0, 0, "time").unwrap();
    sheet.write_string(0, 1, "M1").unwrap();
    sheet.write_string(0, 2, "M2").unwrap();
    for (i, value) in activity.iter().enumerate() {
        sheet.write_number((i + 1) as u32, 0, i as f64).unwrap();
        sheet.write_number((i + 1) as u32, 1, *value).unwrap();
        sheet.write_number((i + 1) as u32, 2, *value).unwrap();
    }
    let parsed = parse_workbook(ParseWorkbookRequest {
        bytes: wide.save_to_buffer().unwrap(),
        hint: Some("cohort-id-wide".into()),
        file_stem: None,
        cohort_mode: true,
    })
    .unwrap();
    assert_eq!(parsed.subjects.len(), 2);

    let mut days = Workbook::new();
    let sheet = days.add_worksheet();
    sheet.write_string(0, 0, "subject_id").unwrap();
    sheet.write_string(0, 1, "day 1").unwrap();
    sheet.write_string(0, 2, "day 2").unwrap();
    sheet.write_string(0, 3, "day 3").unwrap();
    let mut row = 1u32;
    for id in ["D1", "D2"] {
        for sample in sample_rows() {
            sheet.write_string(row, 0, id).unwrap();
            sheet.write_number(row, 1, sample[0]).unwrap();
            sheet.write_number(row, 2, sample[1]).unwrap();
            sheet.write_number(row, 3, sample[2]).unwrap();
            row += 1;
        }
    }
    let parsed = parse_workbook(ParseWorkbookRequest {
        bytes: days.save_to_buffer().unwrap(),
        hint: None,
        file_stem: None,
        cohort_mode: true,
    })
    .unwrap();
    assert_eq!(parsed.layout, "cohort-id-wide");
    assert_eq!(parsed.subjects.len(), 2);
}

#[test]
fn explicit_single_on_multi_sheet_scores_first_only() {
    let mut workbook = Workbook::new();
    for name in ["First", "Second"] {
        let sheet = workbook.add_worksheet();
        sheet.set_name(name).unwrap();
        sheet.write_string(0, 0, "Day 1").unwrap();
        sheet.write_string(0, 1, "Day 2").unwrap();
        sheet.write_string(0, 2, "Day 3").unwrap();
        for (i, row) in sample_rows().iter().enumerate() {
            let r = (i + 1) as u32;
            sheet.write_number(r, 0, row[0]).unwrap();
            sheet.write_number(r, 1, row[1]).unwrap();
            sheet.write_number(r, 2, row[2]).unwrap();
        }
    }
    let parsed = parse_workbook(ParseWorkbookRequest {
        bytes: workbook.save_to_buffer().unwrap(),
        hint: Some("single".into()),
        file_stem: Some("book".into()),
        cohort_mode: false,
    })
    .unwrap();
    assert_eq!(parsed.subjects.len(), 1);
    assert_eq!(parsed.subjects[0].subject_id, "book");
}
