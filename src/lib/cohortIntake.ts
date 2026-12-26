/**
 * Purpose:         Parse a multi-file cohort set of CSV, TXT, and Excel recordings.
 * Requirement IDs: REQ-EXCEL, REQ-COHORT
 * Invariants:      First claimed subject id wins. Later duplicates go on the skip list.
 * Failure Modes:   Empty or unreadable files are skipped. An empty keep list is returned to the caller.
 */

import { parseActivity, parseWorkbook } from '../engine';

export interface CohortSubjectInput {
  subjectId: string;
  activity: number[];
}

export interface SkipInput {
  subjectId: string;
  reason: string;
}

function stem(name: string): string {
  return name.replace(/\.[^.]+$/, '') || 'subject';
}

function ext(name: string): string {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i + 1).toLowerCase() : '';
}

export async function parseCohortFiles(files: File[]): Promise<{
  subjects: CohortSubjectInput[];
  skipped: SkipInput[];
}> {
  const subjects: CohortSubjectInput[] = [];
  const skipped: SkipInput[] = [];
  const claimed: string[] = [];
  for (const file of files) {
    const subjectId = stem(file.name);
    const kind = ext(file.name);
    try {
      let activity: number[] = [];
      if (kind === 'csv' || kind === 'txt') {
        const parsed = (await parseActivity(await file.text(), 'csv')) as { activity?: number[] };
        activity = parsed.activity || [];
      } else if (kind === 'xlsx' || kind === 'xls') {
        const bytes = Array.from(new Uint8Array(await file.arrayBuffer()));
        const parsed = (await parseWorkbook(bytes, 'single', subjectId, false)) as {
          subjects?: Array<{ activity: number[] }>;
        };
        activity = parsed.subjects?.[0]?.activity || [];
      } else {
        skipped.push({ subjectId, reason: 'unsupported extension' });
        continue;
      }
      if (activity.length === 0) {
        skipped.push({ subjectId, reason: 'unscoreable' });
        continue;
      }
      if (claimed.includes(subjectId)) {
        skipped.push({ subjectId, reason: 'duplicate' });
        continue;
      }
      claimed.push(subjectId);
      subjects.push({ subjectId, activity });
    } catch (err) {
      skipped.push({ subjectId, reason: err instanceof Error ? err.message : String(err) });
    }
  }
  return { subjects, skipped };
}
