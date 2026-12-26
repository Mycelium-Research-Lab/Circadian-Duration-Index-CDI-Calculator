/**
 * Purpose:         Compose the calculator shell from session state and typed views.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Operator labels use the V5 glossary. Scoring stays in the Rust engine.
 * Failure Modes:   Missing engine data leaves empty or prior UI state. No network calls.
 */
import { APP_VERSION, engineMode } from './engine';
import { CommandBar } from './components/CommandBar';
import { IntakePanel } from './components/IntakePanel';
import { SettingsPanel } from './components/SettingsPanel';
import { ResultsView } from './components/ResultsView';
import { MlView } from './components/MlView';
import { ReportActions } from './components/ReportActions';
import { CohortView } from './components/CohortView';
import { BaselinePanel } from './components/BaselinePanel';
import { clearStoredBaseline, exportBaselineFile, importBaselineFile, saveStoredBaseline } from './persistence/baselineStore';
import { SAMPLE_CSV } from './sample';
import { useCalculatorSession } from './lib/useCalculatorSession';

function SettingsSlot({ session }: { session: ReturnType<typeof useCalculatorSession> }) {
  const {
    response, nDays, resolution, phaseShift, autoShift, autoNon24, periodOverride, periodHours,
    phaseShiftAutoNote, settingHelp, detected, periodStatusLine, strongDraft, modDraft, weakDisplay, modLow,
    setSettingHelp, phaseShiftLockedRef, setPhaseShift, setPhaseShiftAutoNote, runAnalyze, setAutoShift,
    setAutoNon24, setPeriodOverride, setPeriodHours, setStrongDraft, setModDraft, commitThreshold, setStrong, setModerate,
  } = session;
  return (
    <SettingsPanel
      response={response}
      nDays={nDays}
      resolution={resolution}
      phaseShift={phaseShift}
      autoShift={autoShift}
      autoNon24={autoNon24}
      periodOverride={periodOverride}
      periodHours={periodHours}
      phaseShiftAutoNote={phaseShiftAutoNote}
      settingHelp={settingHelp}
      detected={detected}
      periodStatusLine={periodStatusLine}
      strongDraft={strongDraft}
      modDraft={modDraft}
      weakDisplay={weakDisplay}
      modLow={modLow}
      onToggleHelp={(id) => setSettingHelp((cur) => (cur === id ? null : id))}
      onPhaseShift={(on) => {
        phaseShiftLockedRef.current = true;
        setPhaseShift(on);
        setPhaseShiftAutoNote(false);
        runAnalyze({ phaseShift: on }).catch(() => {});
      }}
      onAutoShift={setAutoShift}
      onAutoNon24={(on) => {
        setAutoNon24(on);
        if (!on) {
          setPeriodOverride(false);
          setPeriodHours(24);
        }
        runAnalyze({
          autoNon24: on,
          customPeriod: on && periodOverride,
          periodHours: on ? periodHours : 24,
        }).catch(() => {});
      }}
      onPeriodHours={setPeriodHours}
      onPeriodBlur={(raw) => {
        const n = Number(raw);
        if (Number.isFinite(n) && n >= 20 && n <= 28) {
          runAnalyze({ autoNon24: true, customPeriod: true, periodHours: n }).catch(() => {});
        }
      }}
      onManualOverride={() => {
        setPeriodOverride(true);
        const start = detected?.period && Number.isFinite(Number(detected.period)) ? Number(detected.period) : 24;
        setPeriodHours(start);
      }}
      onUseAuto={() => {
        setPeriodOverride(false);
        setPeriodHours(24);
        runAnalyze({ autoNon24: true, customPeriod: false, periodHours: 24 }).catch(() => {});
      }}
      onStrongDraft={setStrongDraft}
      onModDraft={setModDraft}
      onCommitStrong={(v) => commitThreshold('Strong threshold', v, setStrong, setStrongDraft)}
      onCommitMod={(v) => commitThreshold('Moderate threshold', v, setModerate, setModDraft)}
    />
  );
}

function IntakeSlot({ session }: { session: ReturnType<typeof useCalculatorSession> }) {
  const {
    inputKind, setInputKind, csvData, setCsvData, manualData, setManualData, busy, thresholdError, toast,
    fileRef, runAnalyze, handleSetBaseline, unlockPhaseShift, setToast, handleFile, handleWorkbook,
    handleCohortFiles, intakeMode, setIntakeMode,
  } = session;
  return (
    <IntakePanel
      inputKind={inputKind}
      setInputKind={setInputKind}
      csvData={csvData}
      setCsvData={setCsvData}
      manualData={manualData}
      setManualData={setManualData}
      busy={busy}
      thresholdError={thresholdError}
      toast={toast}
      fileRef={fileRef}
      onCalculate={() => { runAnalyze().catch(() => {}); }}
      onSetBaseline={handleSetBaseline}
      onSample={() => {
        unlockPhaseShift();
        setInputKind('csv');
        setCsvData(SAMPLE_CSV);
        runAnalyze({ csvText: SAMPLE_CSV, inputKind: 'csv' }).then(() => setToast('Sample loaded · 3 days × 24 hourly bins')).catch(() => {});
      }}
      onFile={handleFile}
      onWorkbook={handleWorkbook}
      onCohortFiles={handleCohortFiles}
      intakeMode={intakeMode}
      setIntakeMode={setIntakeMode}
    />
  );
}

function WorkspaceSlot({ session }: { session: ReturnType<typeof useCalculatorSession> }) {
  const {
    tab, setTab, response, nDays, resolution, strong, moderate, artifactsOn, excludedBins, appliedNote,
    handleExportReport, handleExportFeatures, setArtifactsOn, artifacts, setExcludedBins, runAnalyze,
    flagged, toggleBin, setSupervisedModel, setToast, applySuggested, resetThresholds, baseline, comparison,
    cohort, setResponse, errorBanner, busy,
  } = session;
  return (
    <div className="workspace">
      {errorBanner && <div className="error-banner" role="alert">{errorBanner}</div>}
      {busy && <p className="sub" aria-busy="true">Scoring is in progress. Layout space stays reserved.</p>}
      {tab === 'results' ? (
        <ResultsView response={response} nDays={nDays} resolution={resolution} onExport={handleExportReport} baseline={baseline} comparison={comparison} />
      ) : tab === 'ml' ? (
        <MlView
          response={response}
          nDays={nDays}
          resolution={resolution}
          strong={strong}
          moderate={moderate}
          artifactsOn={artifactsOn}
          excludedBins={excludedBins}
          appliedNote={appliedNote}
          onExportFeatures={handleExportFeatures}
          onArtifactsOn={(on) => {
            setArtifactsOn(on);
            const next = on
              ? (artifacts?.flags || []).map((f, i) => (f ? i : null)).filter((x): x is number => x != null)
              : [];
            setExcludedBins(next);
            runAnalyze({ artifactsOn: on, excludedBins: next }).catch(() => {});
          }}
          onExcludeAll={() => {
            const next = flagged.map((b) => b.bin);
            setExcludedBins(next);
            runAnalyze({ artifactsOn: true, excludedBins: next }).catch(() => {});
          }}
          onKeepAll={() => {
            setExcludedBins([]);
            runAnalyze({ artifactsOn: true, excludedBins: [] }).catch(() => {});
          }}
          onToggleBin={toggleBin}
          onLoadModel={(model, name) => {
            if (!model) {
              setToast(name);
              return;
            }
            setSupervisedModel(model);
            runAnalyze({ supervisedModel: model }).catch(() => {});
            setToast(`Loaded supervised model ${name}`);
          }}
          onApplySuggested={applySuggested}
          onResetThresholds={resetThresholds}
        />
      ) : (
        <CohortView
          cohort={cohort}
          onOpenRow={(subjectId) => {
            const found = cohort?.subjects.find((s) => s.subjectId === subjectId);
            if (!found) return;
            setResponse(found.response);
            setTab('results');
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  const session = useCalculatorSession();
  const { tab, setTab, theme, setTheme, envMeta, handleExportReport, handleExportPdf, baseline, setBaseline, setComparison, setToast } = session;
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <CommandBar tab={tab} theme={theme} onTab={setTab} onTheme={setTheme} />
      <div className="env-strip" role="note" aria-label="Environment and data status">
        <div className="env-left">
          <span className="env-tag">RESEARCH WORKBENCH · OFFLINE-READY · LOCAL RUST ENGINE</span>
          <span className="env-meta">{envMeta}</span>
        </div>
        <ReportActions onPrint={() => window.print()} onExportReport={handleExportReport} onExportPdf={handleExportPdf} />
      </div>
      <main className="layout" id="main" tabIndex={-1}>
        <aside className="sidebar" aria-label="Data input and calibration">
          <SettingsSlot session={session} />
          <IntakeSlot session={session} />
          <BaselinePanel
            baseline={baseline}
            onExport={() => { if (baseline) exportBaselineFile(baseline); }}
            onImport={async (file) => {
              const record = await importBaselineFile(file);
              if (!record) {
                setToast('Baseline file rejected. Scoring still runs. Comparison stays off.');
                return;
              }
              saveStoredBaseline(record);
              setBaseline(record);
              setToast('Baseline imported');
            }}
            onClear={() => {
              if (!window.confirm('Clear the stored baseline? This action is local and cannot be undone except by import.')) return;
              clearStoredBaseline();
              setBaseline(null);
              setComparison(null);
            }}
          />
        </aside>
        <WorkspaceSlot session={session} />
      </main>
      <div className="footer-note">
        <span>Circadian Duration Index (CDI) Calculator v{APP_VERSION} · Tool created by Joey Taylor | Methodology by Dr. Melissa E. Richardson PhD</span>
        <span className="mono">Mycelium UI · Dark Slate + Orbital Cyan · {engineMode() === 'tauri' ? 'Tauri v2' : 'browser WASM'}</span>
      </div>
    </>
  );
}
