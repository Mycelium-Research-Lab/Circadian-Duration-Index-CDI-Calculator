/**
 * Purpose:         Compose the calculator shell from session state and typed views.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Operator labels use the V5 glossary. Scoring stays in the Rust engine.
 * Failure Modes:   Missing engine data leaves empty or prior UI state. No network calls.
 */
import { useEffect, useRef } from 'react';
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

type Session = ReturnType<typeof useCalculatorSession>;

function settingsHandlers(session: Session) {
  return {
    onToggleHelp: (id: string) => session.setSettingHelp((cur) => (cur === id ? null : id)),
    onPhaseShift: (on: boolean) => {
      session.phaseShiftLockedRef.current = true;
      session.setPhaseShift(on);
      session.setPhaseShiftAutoNote(false);
      session.runAnalyze({ phaseShift: on }).catch(() => {});
    },
    onAutoNon24: (on: boolean) => {
      session.setAutoNon24(on);
      if (!on) {
        session.setPeriodOverride(false);
        session.setPeriodHours(24);
      }
      session.runAnalyze({
        autoNon24: on,
        customPeriod: on && session.periodOverride,
        periodHours: on ? session.periodHours : 24,
      }).catch(() => {});
    },
    onPeriodBlur: (raw: string) => {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 20 && n <= 28) {
        session.runAnalyze({ autoNon24: true, customPeriod: true, periodHours: n }).catch(() => {});
      }
    },
    onManualOverride: () => {
      session.setPeriodOverride(true);
      const start = session.detected?.period && Number.isFinite(Number(session.detected.period)) ? Number(session.detected.period) : 24;
      session.setPeriodHours(start);
    },
    onUseAuto: () => {
      session.setPeriodOverride(false);
      session.setPeriodHours(24);
      session.runAnalyze({ autoNon24: true, customPeriod: false, periodHours: 24 }).catch(() => {});
    },
  };
}

function SettingsSlot({ session }: { session: Session }) {
  const handlers = settingsHandlers(session);
  return (
    <SettingsPanel
      response={session.response}
      nDays={session.nDays}
      resolution={session.resolution}
      phaseShift={session.phaseShift}
      autoShift={session.autoShift}
      autoNon24={session.autoNon24}
      periodOverride={session.periodOverride}
      periodHours={session.periodHours}
      phaseShiftAutoNote={session.phaseShiftAutoNote}
      settingHelp={session.settingHelp}
      detected={session.detected}
      periodStatusLine={session.periodStatusLine}
      strongDraft={session.strongDraft}
      modDraft={session.modDraft}
      weakDisplay={session.weakDisplay}
      modLow={session.modLow}
      onToggleHelp={handlers.onToggleHelp}
      onPhaseShift={handlers.onPhaseShift}
      onAutoShift={session.setAutoShift}
      onAutoNon24={handlers.onAutoNon24}
      onPeriodHours={session.setPeriodHours}
      onPeriodBlur={handlers.onPeriodBlur}
      onManualOverride={handlers.onManualOverride}
      onUseAuto={handlers.onUseAuto}
      onStrongDraft={session.setStrongDraft}
      onModDraft={session.setModDraft}
      onCommitStrong={(v) => session.commitThreshold('Strong threshold', v, session.setStrong, session.setStrongDraft)}
      onCommitMod={(v) => session.commitThreshold('Moderate threshold', v, session.setModerate, session.setModDraft)}
    />
  );
}

function IntakeSlot({ session }: { session: Session }) {
  return (
    <IntakePanel
      inputKind={session.inputKind}
      setInputKind={session.setInputKind}
      csvData={session.csvData}
      setCsvData={session.setCsvData}
      manualData={session.manualData}
      setManualData={session.setManualData}
      busy={session.busy}
      thresholdError={session.thresholdError}
      toast={session.toast}
      fileRef={session.fileRef}
      onCalculate={() => { session.runAnalyze().catch(() => {}); }}
      onSetBaseline={session.handleSetBaseline}
      onSample={() => {
        session.unlockPhaseShift();
        session.setInputKind('csv');
        session.setCsvData(SAMPLE_CSV);
        session.runAnalyze({ csvText: SAMPLE_CSV, inputKind: 'csv' }).then(() => session.setToast('Sample loaded · 3 days × 24 hourly bins')).catch(() => {});
      }}
      onFile={session.handleFile}
      onWorkbook={session.handleWorkbook}
      onCohortFiles={session.handleCohortFiles}
      intakeMode={session.intakeMode}
      setIntakeMode={session.setIntakeMode}
    />
  );
}

function resultsOrMl(session: Session) {
  if (session.tab === 'results') {
    return (
      <ResultsView response={session.response} nDays={session.nDays} resolution={session.resolution} onExport={session.handleExportReport} baseline={session.baseline} comparison={session.comparison} />
    );
  }
  if (session.tab === 'ml') {
    return <MlSlot session={session} />;
  }
  return (
    <CohortView
      cohort={session.cohort}
      onOpenRow={(subjectId) => {
        const found = session.cohort?.subjects.find((s) => s.subjectId === subjectId);
        if (!found) return;
        session.setResponse(found.response);
        session.setTab('results');
      }}
    />
  );
}

function mlHandlers(session: Session) {
  return {
    onArtifactsOn: (on: boolean) => {
      session.setArtifactsOn(on);
      const next = on
        ? (session.artifacts?.flags || []).map((f, i) => (f ? i : null)).filter((x): x is number => x != null)
        : [];
      session.setExcludedBins(next);
      session.runAnalyze({ artifactsOn: on, excludedBins: next }).catch(() => {});
    },
    onExcludeAll: () => {
      const next = session.flagged.map((b) => b.bin);
      session.setExcludedBins(next);
      session.runAnalyze({ artifactsOn: true, excludedBins: next }).catch(() => {});
    },
    onKeepAll: () => {
      session.setExcludedBins([]);
      session.runAnalyze({ artifactsOn: true, excludedBins: [] }).catch(() => {});
    },
    onLoadModel: (model: unknown, name: string) => {
      if (!model) {
        session.setToast(name);
        return;
      }
      session.setSupervisedModel(model);
      session.runAnalyze({ supervisedModel: model }).catch(() => {});
      session.setToast(`Loaded supervised model ${name}`);
    },
  };
}

function MlSlot({ session }: { session: Session }) {
  const handlers = mlHandlers(session);
  return (
    <MlView
      response={session.response}
      nDays={session.nDays}
      resolution={session.resolution}
      strong={session.strong}
      moderate={session.moderate}
      artifactsOn={session.artifactsOn}
      excludedBins={session.excludedBins}
      appliedNote={session.appliedNote}
      onExportFeatures={session.handleExportFeatures}
      onArtifactsOn={handlers.onArtifactsOn}
      onExcludeAll={handlers.onExcludeAll}
      onKeepAll={handlers.onKeepAll}
      onToggleBin={session.toggleBin}
      onLoadModel={handlers.onLoadModel}
      onApplySuggested={session.applySuggested}
      onResetThresholds={session.resetThresholds}
    />
  );
}

function WorkspaceSlot({ session }: { session: Session }) {
  return (
    <div className="workspace" id="workspace-panel">
      {session.errorBanner && (
        <div className="error-banner" role="alert"><strong>Error</strong> {session.errorBanner}</div>
      )}
      {session.errorBanner && session.response && (
        <p className="stale-note">Previous score. The latest action failed. These numbers are not the result of that action.</p>
      )}
      {session.busy && <p className="sub" aria-busy="true">Scoring is in progress. Layout space stays reserved.</p>}
      {resultsOrMl(session)}
    </div>
  );
}

function useNarrowScroll(tab: string, errorBanner: string) {
  const seen = useRef(false);
  useEffect(() => {
    if (!seen.current) {
      seen.current = true;
      return;
    }
    if (!window.matchMedia('(max-width: 1100px)').matches) return;
    document.getElementById('workspace-panel')?.scrollIntoView({ block: 'start' });
  }, [tab]);
  useEffect(() => {
    if (!errorBanner) return;
    if (!window.matchMedia('(max-width: 1100px)').matches) return;
    document.querySelector('.error-banner')?.scrollIntoView({ block: 'start' });
  }, [errorBanner]);
}

export default function App() {
  const session = useCalculatorSession();
  const { tab, setTab, theme, setTheme, envMeta, handleExportReport, handleExportPdf, baseline, setBaseline, setComparison, setToast } = session;
  useNarrowScroll(tab, session.errorBanner);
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
              setToast('Baseline cleared');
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
