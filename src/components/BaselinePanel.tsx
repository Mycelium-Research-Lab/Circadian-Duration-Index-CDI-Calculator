/**
 * Purpose:         Show the stored baseline and export, import, or clear actions.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Only one baseline is active. Labels stay Set Baseline and Baseline comparison.
 * Failure Modes:   A rejected import leaves scoring available. Clear requires confirmation.
 */
import { useRef } from 'react';
import type { BaselineRecord } from '../engine/types';
import { fmtNum, formatStamp } from '../lib/format';

export function BaselinePanel({
  baseline,
  onExport,
  onImport,
  onClear,
}: {
  baseline: BaselineRecord | null;
  onExport: () => void;
  onImport: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  return (
    <section className="card card-pad" aria-label="Baseline">
      <h2 className="card-title">Baseline</h2>
      {baseline ? (
        <p className="sub">
          Stored CDI {fmtNum(baseline.result.cdi)} · {baseline.result.consolidation}
          {' · '}
          Last saved {formatStamp(baseline.savedAt, baseline.timeZone)}
        </p>
      ) : (
        <p className="sub">No baseline stored. Score a control recording, then Set Baseline.</p>
      )}
      <div className="btn-row btn-row-wrap">
        <button className="btn btn-sm" type="button" disabled={!baseline} onClick={onExport}>Export baseline</button>
        <button className="btn btn-sm" type="button" onClick={() => inputRef.current?.click()}>Import baseline</button>
        <button className="btn btn-sm" type="button" disabled={!baseline} onClick={onClear}>Clear baseline</button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImport(file);
          e.target.value = '';
        }}
      />
    </section>
  );
}
