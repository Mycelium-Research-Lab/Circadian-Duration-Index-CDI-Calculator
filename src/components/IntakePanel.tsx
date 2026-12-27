/**
 * Purpose:         Collect single-subject or cohort activity and start scoring.
 * Requirement IDs: REQ-SURFACES, REQ-EXCEL, REQ-COHORT
 * Invariants:      Operator labels use the V5 glossary. Sample remains a single-subject control.
 * Failure Modes:   Empty file picks are ignored. Busy scoring disables Calculate CDI.
 */
import { useRef, type ChangeEvent, type RefObject } from 'react';
import { IconCalc, IconUpload } from '../icons';
import { SAMPLE_CSV } from '../sample';

export type IntakePanelProps = {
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
};

function IntakeModeTabs({ intakeMode, setIntakeMode }: { intakeMode: 'single' | 'cohort'; setIntakeMode: (mode: 'single' | 'cohort') => void }) {
  return (
    <div className="seg" role="tablist" aria-label="Intake mode">
      <button type="button" role="tab" aria-selected={intakeMode === 'single'} onClick={() => setIntakeMode('single')}>Single</button>
      <button type="button" role="tab" aria-selected={intakeMode === 'cohort'} onClick={() => setIntakeMode('cohort')}>Cohort</button>
    </div>
  );
}

function SingleIntake(props: IntakePanelProps) {
  return (
    <>
      <div className="seg" role="tablist" aria-label="Input method">
        <button type="button" role="tab" aria-selected={props.inputKind === 'manual'} onClick={() => props.setInputKind('manual')}>Manual Input</button>
        <button type="button" role="tab" aria-selected={props.inputKind === 'csv'} onClick={() => props.setInputKind('csv')}>CSV Upload</button>
      </div>
      {props.inputKind === 'manual' ? (
        <>
          <p className="hint intake-help" id="manual-paste-help">
            Commas, spaces, tabs, and line breaks separate one count from the next. Paste every count in time order. After the last count of a day, continue with the first count of the next day. The calculator detects 1 to 14 days from the total number of counts. Use CSV Upload when each day is its own column.
          </p>
          <textarea
            className="data-area"
            aria-label="Activity data"
            aria-describedby="manual-paste-help"
            placeholder="Paste counts in time order"
            value={props.manualData}
            onChange={(e) => props.setManualData(e.target.value)}
          />
        </>
      ) : (
        <>
          <label className="drop" htmlFor="csv-file">
            <IconUpload /> Click to upload CSV, TXT, or Excel file
          </label>
          <input id="csv-file" ref={props.fileRef} type="file" accept=".csv,.txt,.xlsx,.xls" hidden onChange={(e: ChangeEvent<HTMLInputElement>) => props.onFile(e.target.files?.[0])} />
          <textarea className="data-area" aria-label="CSV data" spellCheck="false" value={props.csvData} onChange={(e) => props.setCsvData(e.target.value)} />
        </>
      )}
    </>
  );
}

function CohortIntake({ onCohortFiles }: { onCohortFiles?: (files: File[]) => void }) {
  const workbookRef = useRef<HTMLInputElement | null>(null);
  return (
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
  );
}

function IntakeActions(props: IntakePanelProps) {
  return (
    <>
      <div className="btn-row">
        <button className="btn btn-primary" type="button" disabled={props.busy} onClick={props.onCalculate}>
          <IconCalc /> Calculate CDI
        </button>
        <button className="btn" type="button" onClick={props.onSetBaseline}>Set Baseline</button>
        <button className="btn" type="button" onClick={props.onSample}>Sample</button>
      </div>
      <div className={`toast${props.thresholdError ? ' error' : ''}`} role="status" aria-live="polite">{props.thresholdError || props.toast}</div>
      <span hidden>{SAMPLE_CSV.slice(0, 0)}</span>
    </>
  );
}

export function IntakePanel(props: IntakePanelProps) {
  return (
    <section className="card card-pad">
      <IntakeModeTabs intakeMode={props.intakeMode} setIntakeMode={props.setIntakeMode} />
      {props.intakeMode === 'single' ? <SingleIntake {...props} /> : <CohortIntake onCohortFiles={props.onCohortFiles} />}
      <IntakeActions {...props} />
    </section>
  );
}
