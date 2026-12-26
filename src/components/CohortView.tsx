/**
 * Purpose:         Show the cohort table, skip list, baseline deltas, and row drill-in.
 * Requirement IDs: REQ-COHORT, REQ-BASELINE
 * Invariants:      Empty cohort explains the next action. Drift is labeled in text, not color alone.
 * Failure Modes:   Missing cohort stays on the empty state. Open is ignored for unknown ids.
 */

import type { CohortResult } from '../engine/types';
import { fmtNum } from '../lib/format';

function CohortEmpty() {
  return (
    <section role="tabpanel" aria-label="Cohort">
      <div className="workspace">
        <h1>Cohort</h1>
        <p className="sub">No cohort scored yet. Switch intake to Cohort, choose a workbook or recording files, then score every subject with the same thresholds.</p>
      </div>
    </section>
  );
}

function CohortTable({ cohort, onOpenRow }: { cohort: CohortResult; onOpenRow: (subjectId: string) => void }) {
  if (cohort.rows.length === 0) {
    return <p className="sub">The cohort table is empty. Choose files and score every subject.</p>;
  }
  return (
    <table>
      <caption>Cohort scores</caption>
      <thead>
        <tr>
          <th>Subject</th>
          <th className="r">CDI</th>
          <th className="r">Period h</th>
          <th>Consolidation</th>
          <th className="r">Baseline CDI</th>
          <th className="r">Delta CDI</th>
          <th>Drift</th>
          <th>Open</th>
        </tr>
      </thead>
      <tbody>
        {cohort.rows.map((row) => (
          <tr key={row.subjectId}>
            <td>{row.subjectId}</td>
            <td className="r">{fmtNum(row.cdi)}</td>
            <td className="r">{fmtNum(row.periodHours, 1)}</td>
            <td>{row.consolidation}</td>
            <td className="r">{fmtNum(row.baselineCdi)}</td>
            <td className="r">{fmtNum(row.deltaCdi)}</td>
            <td>{row.drift ? 'Drift' : 'No drift'}</td>
            <td>
              <button className="btn btn-sm" type="button" onClick={() => onOpenRow(row.subjectId)}>Open</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function CohortView({
  cohort,
  onOpenRow,
}: {
  cohort: CohortResult | null;
  onOpenRow: (subjectId: string) => void;
}) {
  if (!cohort) return <CohortEmpty />;
  return (
    <section role="tabpanel" aria-label="Cohort">
      <div className="workspace">
        <h1>Cohort</h1>
        <p className="sub">Each row uses the same Strong and Moderate thresholds. Open a row to inspect Results and ML.</p>
        <CohortTable cohort={cohort} onOpenRow={onOpenRow} />
        {cohort.skipped.length > 0 && (
          <p className="hint">Skipped: {cohort.skipped.map((s) => `${s.subjectId} (${s.reason})`).join(', ')}</p>
        )}
      </div>
    </section>
  );
}
