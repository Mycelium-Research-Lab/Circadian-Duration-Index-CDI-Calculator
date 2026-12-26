/**
 * Purpose:         Score workbook and multi-file cohort intake without growing App.tsx past 500 lines.
 * Requirement IDs: REQ-EXCEL, REQ-COHORT, REQ-SURFACES
 * Invariants:      Cohort mode uses one settings set. Single Excel still scores one subject.
 * Failure Modes:   Parse or score errors return an operator banner. The caller keeps prior results.
 */

import { parseWorkbook, scoreCohort } from '../engine';
import type { BaselineRecord, CohortResult } from '../engine/types';
import { parseCohortFiles } from './cohortIntake';
import { operatorError } from './errors';
import { currentSettings } from './session';

export async function scoreWorkbookFile(opts: {
  file: File;
  cohortMode: boolean;
  strong: number;
  moderate: number;
  periodHours: number;
  autoNon24: boolean;
  phaseShift: boolean;
  artifactsOn: boolean;
  baseline: BaselineRecord | null;
}): Promise<{ kind: 'cohort'; cohort: CohortResult } | { kind: 'single'; activity: number[] }> {
  const buf = new Uint8Array(await opts.file.arrayBuffer());
  const parsed = (await parseWorkbook(
    Array.from(buf),
    opts.cohortMode ? undefined : 'single',
    opts.file.name.replace(/\.[^.]+$/, ''),
    opts.cohortMode,
  )) as {
    subjects?: Array<{ subjectId: string; activity: number[] }>;
    skipped?: Array<{ subjectId: string; reason: string }>;
  };
  if (opts.cohortMode) {
    const cohort = await scoreCohort({
      subjects: parsed.subjects || [],
      skipped: parsed.skipped || [],
      settings: currentSettings(opts.strong, opts.moderate, opts.periodHours, opts.autoNon24, opts.phaseShift, opts.artifactsOn),
      baseline: opts.baseline,
    });
    return { kind: 'cohort', cohort };
  }
  const activity = parsed.subjects?.[0]?.activity;
  if (!activity) throw new Error('Workbook did not yield a subject activity series');
  return { kind: 'single', activity };
}

export async function scoreCohortFileSet(opts: {
  files: File[];
  strong: number;
  moderate: number;
  periodHours: number;
  autoNon24: boolean;
  phaseShift: boolean;
  artifactsOn: boolean;
  baseline: BaselineRecord | null;
}): Promise<CohortResult> {
  if (opts.files.length === 1 && /\.(xlsx|xls)$/i.test(opts.files[0].name)) {
    const scored = await scoreWorkbookFile({ ...opts, file: opts.files[0], cohortMode: true });
    if (scored.kind !== 'cohort') throw new Error('Cohort workbook did not yield subjects');
    return scored.cohort;
  }
  const parsed = await parseCohortFiles(opts.files);
  return scoreCohort({
    subjects: parsed.subjects,
    skipped: parsed.skipped,
    settings: currentSettings(opts.strong, opts.moderate, opts.periodHours, opts.autoNon24, opts.phaseShift, opts.artifactsOn),
    baseline: opts.baseline,
  });
}

export function intakeFailure(err: unknown, fallback: string): string {
  return operatorError(err, fallback);
}
