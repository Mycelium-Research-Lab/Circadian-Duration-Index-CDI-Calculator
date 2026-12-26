/**
 * Purpose:         IntakePanel UI module for CDI Calculator V5.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Operator labels use the V5 glossary. Scoring stays in the Rust engine.
 * Failure Modes:   Missing engine data leaves empty or prior UI state. No network calls.
 */
import { useRef, type ChangeEvent, type RefObject } from 'react';
import { IconCalc, IconUpload } from '../icons';
import { SAMPLE_CSV } from '../sample';

export function IntakePanel({
  inputKind,
  setInputKind,
  csvData,
  setCsvData,
  manualData,
  setManualData,
  busy,
  thresholdError,
  toast,
  fileRef,
  onCalculate,
  onSetBaseline,
  onSample,
  onFile,
  onWorkbook,
  onCohortFiles,
  intakeMode,
  setIntakeMode,
}: {
  inputKind: string;
  setInputKind: (kind: string) => void;
  csvData: string;
  setCsvData: (value: string) => void;
  manualData: string;
  setManualData: (value: string) => void;
  busy: boolean;
  thresholdError: string;
  toast: string;
  fileRef: RefObject<HTMLInputElement>;
  onCalculate: () => void;
  onSetBaseline: () => void;
  onSample: () => void;
  onFile: (file?: File) => void;
  onWorkbook?: (file?: File) => void;
  onCohortFiles?: (files: File[]) => void;
  intakeMode: 'single' | 'cohort';
  setIntakeMode: (mode: 'single' | 'cohort') => void;
}) {
  const workbookRef = useRef<HTMLInputElement | null>(null);
  return (
    <section className="card card-pad">
      <div className="seg" role="tablist" aria-label="Intake mode">
        <button type="button" role="tab" aria-selected={intakeMode === 'single'} onClick={() => setIntakeMode('single')}>Single</button>
        <button type="button" role="tab" aria-selected={intakeMode === 'cohort'} onClick={() => setIntakeMode('cohort')}>Cohort</button>
      </div>
      {intakeMode === 'single' ? (
        <>
          <div className="seg" role="tablist" aria-label="Input method">
            <button type="button" role="tab" aria-selected={inputKind === 'manual'} onClick={() => setInputKind('manual')}>Manual Input</button>
            <button type="button" role="tab" aria-selected={inputKind === 'csv'} onClick={() => setInputKind('csv')}>CSV Upload</button>
          </div>
          {inputKind === 'manual' ? (
            <textarea className="data-area" aria-label="Activity data" placeholder="Copy and paste data from CSV or similar table..." value={manualData} onChange={(e) => setManualData(e.target.value)} />
          ) : (
            <>
              <label className="drop" htmlFor="csv-file">
                <IconUpload /> Click to upload CSV, TXT, or Excel file
              </label>
              <input id="csv-file" ref={fileRef} type="file" accept=".csv,.txt,.xlsx,.xls" hidden onChange={(e: ChangeEvent<HTMLInputElement>) => onFile(e.target.files?.[0])} />
              <textarea className="data-area" aria-label="CSV data" spellCheck="false" value={csvData} onChange={(e) => setCsvData(e.target.value)} />
            </>
          )}
        </>
      ) : (
        <>
          <label className="drop" htmlFor="cohort-file">
            <IconUpload /> Click to upload a cohort workbook or recording files
          </label>
          <input
            id="cohort-file"
            ref={workbookRef}
            type="file"
            accept=".csv,.txt,.xlsx,.xls"
            multiple
            hidden
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              const files = e.target.files;
              if (!files || files.length === 0) return;
              onCohortFiles?.(Array.from(files));
              e.target.value = '';
            }}
          />
          <p className="hint">Cohort mode scores every subject with the same thresholds. Sample remains a single-subject control.</p>
        </>
      )}
      <div className="btn-row">
        <button className="btn btn-primary" type="button" disabled={busy} onClick={onCalculate}>
          <IconCalc /> Calculate CDI
        </button>
        <button className="btn" type="button" onClick={onSetBaseline}>Set Baseline</button>
        <button className="btn" type="button" onClick={onSample}>Sample</button>
      </div>
      <div className={`toast${thresholdError ? ' error' : ''}`} role="status" aria-live="polite">{thresholdError || toast}</div>
      <span hidden>{SAMPLE_CSV.slice(0, 0)}</span>
    </section>
  );
}
