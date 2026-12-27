/**
 * Purpose:         Hold calculator session state, intake, scoring, and baseline actions.
 * Requirement IDs: REQ-SURFACES, REQ-BASELINE, REQ-COHORT
 * Invariants:      Session state lives outside App.tsx. Visible labels and CDI stay unchanged.
 * Failure Modes:   Scoring errors set a banner. Missing engine data leaves empty or prior UI state.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analyzeActivity, compareBaseline, engineMode } from '../engine';
import { operatorError } from './errors';
import { intakeFailure, scoreCohortFileSet, scoreWorkbookFile } from './intakeHandlers';
import type { AnalyzeRequest, AnalyzeResponse, BaselineCompare, BaselineRecord, CohortResult } from '../engine/types';
import { SAMPLE_CSV } from '../sample';
import { consolidationShort, fmtNum, fmtThr, sessionStamp } from './format';
import { exportFeatures, exportJsonReport, exportPdfReport } from './exports';
import { baselineFromResponse, commitThresholdValue, currentSettings, periodStatusLine as buildPeriodStatus } from './session';
import { loadStoredBaseline, loadStoredBaselineAsync, saveStoredBaseline } from '../persistence/baselineStore';

type AnalyzeOverrides = AnalyzeRequest & {
  strong?: number;
  moderate?: number;
  phaseShift?: boolean;
  autoShift?: boolean;
  autoNon24?: boolean;
  customPeriod?: boolean;
  artifactsOn?: boolean;
};

function useSessionState() {
  const [theme, setTheme] = useState(() => localStorage.getItem('cdi-theme') || 'daylight');
  const [sessionId] = useState(() => sessionStamp());
  const [tab, setTab] = useState('results');
  const [inputKind, setInputKind] = useState('csv');
  const [intakeMode, setIntakeMode] = useState<'single' | 'cohort'>('single');
  const [csvData, setCsvData] = useState(SAMPLE_CSV);
  const [manualData, setManualData] = useState('');
  const [phaseShift, setPhaseShift] = useState(false);
  const [autoShift, setAutoShift] = useState(true);
  const [autoNon24, setAutoNon24] = useState(true);
  const [periodOverride, setPeriodOverride] = useState(false);
  const [periodHours, setPeriodHours] = useState(24);
  const [strongDraft, setStrongDraft] = useState('0.33');
  const [modDraft, setModDraft] = useState('0.66');
  const [strong, setStrong] = useState(0.33);
  const [moderate, setModerate] = useState(0.66);
  const [thresholdError, setThresholdError] = useState('');
  const [artifactsOn, setArtifactsOn] = useState(false);
  const [excludedBins, setExcludedBins] = useState<number[]>([]);
  const [supervisedModel, setSupervisedModel] = useState<unknown>(null);
  const [response, setResponse] = useState<AnalyzeResponse | null>(null);
  const [toast, setToast] = useState('Local Rust engine · offline-ready');
  const [errorBanner, setErrorBanner] = useState('');
  const [busy, setBusy] = useState(false);
  const [appliedNote, setAppliedNote] = useState('');
  const [phaseShiftAutoNote, setPhaseShiftAutoNote] = useState(false);
  const [settingHelp, setSettingHelp] = useState<string | null>(null);
  const [baseline, setBaseline] = useState<BaselineRecord | null>(() => loadStoredBaseline());
  const [comparison, setComparison] = useState<BaselineCompare | null>(null);
  const [cohort, setCohort] = useState<CohortResult | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const phaseShiftLockedRef = useRef(false);
  return {
    theme, setTheme, sessionId, tab, setTab, inputKind, setInputKind, intakeMode, setIntakeMode,
    csvData, setCsvData, manualData, setManualData, phaseShift, setPhaseShift, autoShift, setAutoShift,
    autoNon24, setAutoNon24, periodOverride, setPeriodOverride, periodHours, setPeriodHours,
    strongDraft, setStrongDraft, modDraft, setModDraft, strong, setStrong, moderate, setModerate,
    thresholdError, setThresholdError, artifactsOn, setArtifactsOn, excludedBins, setExcludedBins,
    supervisedModel, setSupervisedModel, response, setResponse, toast, setToast, errorBanner, setErrorBanner,
    busy, setBusy, appliedNote, setAppliedNote, phaseShiftAutoNote, setPhaseShiftAutoNote, settingHelp, setSettingHelp,
    baseline, setBaseline, comparison, setComparison, cohort, setCohort, fileRef, phaseShiftLockedRef,
  };
}

type SessionState = ReturnType<typeof useSessionState>;

function useThemeAndHelp(state: SessionState) {
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem('cdi-theme', state.theme);
  }, [state.theme]);
  useEffect(() => {
    if (!state.settingHelp) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') state.setSettingHelp(null);
    };
    const onPointer = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('[data-setting-info]')) return;
      state.setSettingHelp(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('mousedown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [state.settingHelp, state.setSettingHelp]);
}

function buildAnalyzeRequest(state: SessionState, overrides: AnalyzeOverrides): AnalyzeRequest {
  return {
    csvText: overrides.csvText ?? state.csvData,
    manualText: overrides.manualText ?? state.manualData,
    inputKind: overrides.inputKind ?? state.inputKind,
    loadSample: overrides.loadSample ?? false,
    strongThreshold: overrides.strong ?? state.strong,
    moderateThreshold: overrides.moderate ?? state.moderate,
    enablePeriodLengthening: state.phaseShiftLockedRef.current
      ? (overrides.phaseShift ?? state.phaseShift)
      : overrides.phaseShift,
    autoCalculateShift: overrides.autoShift ?? state.autoShift,
    autoNon24Period: overrides.autoNon24 ?? state.autoNon24,
    enableCustomPeriod: (overrides.autoNon24 ?? state.autoNon24) && (overrides.customPeriod ?? state.periodOverride),
    periodHours: overrides.periodHours ?? state.periodHours,
    artifactDetectionEnabled: overrides.artifactsOn ?? state.artifactsOn,
    excludedBins: overrides.excludedBins ?? state.excludedBins,
    supervisedModel: overrides.supervisedModel ?? state.supervisedModel,
    seed: 42,
    activity: overrides.activity,
  };
}

function reportFailure(state: SessionState, banner: string) {
  state.setErrorBanner(banner);
  state.setToast('');
}

function useBaselineComparison(state: SessionState) {
  useEffect(() => {
    if (!state.baseline || !state.response) {
      state.setComparison(null);
      return undefined;
    }
    let cancelled = false;
    const settings = currentSettings(state.strong, state.moderate, state.periodHours, state.autoNon24, state.phaseShift, state.artifactsOn);
    compareBaseline(state.response, state.baseline, settings)
      .then((next) => { if (!cancelled) state.setComparison(next); })
      .catch(() => { if (!cancelled) state.setComparison(null); });
    return () => { cancelled = true; };
  }, [state.baseline, state.response, state.strong, state.moderate, state.periodHours, state.autoNon24, state.phaseShift, state.artifactsOn, state.setComparison]);
}

function useRunAnalyze(state: SessionState) {
  return useCallback(async (overrides: AnalyzeOverrides = {}) => {
    state.setBusy(true);
    try {
      const result = await analyzeActivity(buildAnalyzeRequest(state, overrides));
      state.setResponse(result);
      state.setErrorBanner('');
      if (!state.phaseShiftLockedRef.current) {
        state.setPhaseShift(Boolean(result.phaseShiftApplied));
        state.setPhaseShiftAutoNote(Boolean(result.phaseShiftAuto));
      }
      const settings = currentSettings(overrides.strong ?? state.strong, overrides.moderate ?? state.moderate, state.periodHours, state.autoNon24, state.phaseShift, state.artifactsOn);
      if (state.baseline) {
        try {
          state.setComparison(await compareBaseline(result, state.baseline, settings));
        } catch {
          state.setComparison(null);
        }
      }
      const cdi = result.cdi?.cdi;
      const cons = consolidationShort(result.cdi?.consolidation);
      state.setToast(`CDI ${fmtNum(cdi)} (${cons}) · ${engineMode() === 'tauri' ? 'local Rust engine' : 'WASM engine'}`);
      return result;
    } catch (err) {
      reportFailure(state, operatorError(err, 'Scoring failed'));
      throw err;
    } finally {
      state.setBusy(false);
    }
  }, [state]);
}

function useInitialSample(runAnalyze: (overrides?: AnalyzeOverrides) => Promise<AnalyzeResponse>, setBaseline: SessionState['setBaseline']) {
  useEffect(() => {
    runAnalyze({ loadSample: false, csvText: SAMPLE_CSV, inputKind: 'csv' }).catch(() => {});
    loadStoredBaselineAsync().then((record) => { if (record) setBaseline(record); }).catch(() => {});
    // initial sample calculation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function sessionDerived(state: SessionState) {
  const cdi = state.response?.cdi;
  const ml = state.response?.ml;
  const artifacts = ml?.artifacts;
  const flagged = (artifacts?.bins || []).filter((b) => b.flagged);
  const nDays = state.response?.nDays || 1;
  const resolution = state.response?.resolution || 60;
  const detected = state.response?.detectedPeriod;
  const periodMode = state.response?.periodMode || 'default';
  const usedPeriod = state.response?.periodHours ?? 24;
  const periodStatusLine = buildPeriodStatus({ detected, autoNon24: state.autoNon24, periodOverride: state.periodOverride, periodHours: state.periodHours, periodMode, usedPeriod });
  const envMeta = state.response
    ? `SESSION ${state.sessionId} · ${nDays} day${nDays > 1 ? 's' : ''} × ${cdi?.hourlyData?.length || '-'} bins · ${resolution} min resolution · seed 42`
    : `SESSION ${state.sessionId} · local Rust engine`;
  const weakDisplay = fmtThr(state.moderate + 0.01);
  const modLow = fmtThr(state.strong + 0.01);
  return { cdi, artifacts, flagged, nDays, resolution, detected, periodStatusLine, envMeta, weakDisplay, modLow };
}

function commitThreshold(state: SessionState, name: string, raw: string, setter: (n: number) => void, setDraft: (s: string) => void) {
  const result = commitThresholdValue(name, raw, state.strong, state.moderate);
  if (!result) return;
  if ('error' in result) {
    state.setThresholdError(result.error);
    setDraft(fmtThr(name.startsWith('Strong') ? state.strong : state.moderate));
    return;
  }
  state.setThresholdError('');
  setter(result.value);
  setDraft(fmtThr(result.value));
}

function unlockPhaseShift(state: SessionState) {
  state.phaseShiftLockedRef.current = false;
  state.setPhaseShift(false);
  state.setPhaseShiftAutoNote(false);
}

function handleFile(state: SessionState, file?: File, handleWorkbook?: (file?: File) => void) {
  if (!file) return;
  const name = file.name.toLowerCase();
  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    void handleWorkbook?.(file);
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    unlockPhaseShift(state);
    state.setCsvData(String(reader.result));
    state.setInputKind('csv');
    state.setToast(`Loaded ${file.name}`);
  };
  reader.readAsText(file);
}

async function handleWorkbook(state: SessionState, runAnalyze: (overrides?: AnalyzeOverrides) => Promise<AnalyzeResponse>, file?: File) {
  if (!file) return;
  try {
    const scored = await scoreWorkbookFile({
      strong: state.strong, moderate: state.moderate, periodHours: state.periodHours, autoNon24: state.autoNon24,
      phaseShift: state.phaseShift, artifactsOn: state.artifactsOn, baseline: state.baseline, file, cohortMode: state.intakeMode === 'cohort',
    });
    if (scored.kind === 'cohort') {
      state.setCohort(scored.cohort);
      state.setTab('cohort');
      state.setErrorBanner('');
      state.setToast(`Cohort scored · ${scored.cohort.rows.length} subjects`);
      return;
    }
    unlockPhaseShift(state);
    await runAnalyze({ activity: scored.activity, inputKind: 'activity', csvText: undefined, manualText: undefined });
    state.setToast(`Loaded ${file.name}`);
  } catch (err) {
    reportFailure(state, intakeFailure(err, 'Workbook parse failed'));
  }
}

async function handleCohortFiles(state: SessionState, files: File[]) {
  try {
    const result = await scoreCohortFileSet({
      strong: state.strong, moderate: state.moderate, periodHours: state.periodHours, autoNon24: state.autoNon24,
      phaseShift: state.phaseShift, artifactsOn: state.artifactsOn, baseline: state.baseline, files,
    });
    state.setCohort(result);
    state.setTab('cohort');
    state.setErrorBanner('');
    state.setToast(`Cohort scored · ${result.rows.length} subjects`);
  } catch (err) {
    reportFailure(state, intakeFailure(err, 'Cohort score failed'));
  }
}

async function handleExportPdf(state: SessionState) {
  try {
    await exportPdfReport({ response: state.response, cohort: state.cohort, baseline: state.baseline, comparison: state.comparison });
  } catch (err) {
    reportFailure(state, operatorError(err, 'PDF export failed'));
  }
}

function toggleBin(state: SessionState, runAnalyze: (overrides?: AnalyzeOverrides) => Promise<AnalyzeResponse>, bin: number) {
  const next = state.excludedBins.includes(bin)
    ? state.excludedBins.filter((b) => b !== bin)
    : [...state.excludedBins, bin].sort((a, b) => a - b);
  state.setExcludedBins(next);
  runAnalyze({ artifactsOn: true, excludedBins: next }).catch(() => {});
}

function applySuggested(state: SessionState, runAnalyze: (overrides?: AnalyzeOverrides) => Promise<AnalyzeResponse>) {
  const s = state.response?.ml?.clustering?.suggested?.strong;
  const m = state.response?.ml?.clustering?.suggested?.moderate;
  if (s == null || m == null) return;
  state.setStrong(s);
  state.setModerate(m);
  state.setStrongDraft(fmtThr(s));
  state.setModDraft(fmtThr(m));
  state.setAppliedNote(`Applied ${fmtThr(s)} / ${fmtThr(m)}`);
  runAnalyze({ strong: s, moderate: m }).catch(() => {});
}

function resetThresholds(state: SessionState, runAnalyze: (overrides?: AnalyzeOverrides) => Promise<AnalyzeResponse>) {
  state.setStrong(0.33);
  state.setModerate(0.66);
  state.setStrongDraft('0.33');
  state.setModDraft('0.66');
  state.setAppliedNote('');
  runAnalyze({ strong: 0.33, moderate: 0.66 }).catch(() => {});
}

function handleSetBaseline(state: SessionState, runAnalyze: (overrides?: AnalyzeOverrides) => Promise<AnalyzeResponse>) {
  runAnalyze().then((r) => {
    if (!r) return;
    if (state.baseline && !window.confirm('Replace the stored baseline? This replaces the one active baseline.')) return;
    const record = baselineFromResponse(r, currentSettings(state.strong, state.moderate, state.periodHours, state.autoNon24, state.phaseShift, state.artifactsOn));
    const saved = saveStoredBaseline(record);
    state.setBaseline(record);
    state.setToast(saved ? `Baseline set · CDI ${fmtNum(r.cdi?.cdi)}` : 'Baseline was not saved. Scoring still ran. Export still works.');
  }).catch(() => {});
}

export function useCalculatorSession() {
  const state = useSessionState();
  const runAnalyze = useRunAnalyze(state);
  useThemeAndHelp(state);
  useBaselineComparison(state);
  useInitialSample(runAnalyze, state.setBaseline);
  const derived = useMemo(() => sessionDerived(state), [state]);
  const weakDisplay = useMemo(() => fmtThr(state.moderate + 0.01), [state.moderate]);
  const modLow = useMemo(() => fmtThr(state.strong + 0.01), [state.strong]);
  return {
    ...state,
    ...derived,
    weakDisplay,
    modLow,
    commitThreshold: (name: string, raw: string, setter: (n: number) => void, setDraft: (s: string) => void) => commitThreshold(state, name, raw, setter, setDraft),
    runAnalyze,
    unlockPhaseShift: () => unlockPhaseShift(state),
    handleFile: (file?: File) => handleFile(state, file, (next) => { void handleWorkbook(state, runAnalyze, next); }),
    handleWorkbook: (file?: File) => handleWorkbook(state, runAnalyze, file),
    handleCohortFiles: (files: File[]) => handleCohortFiles(state, files),
    handleExportReport: () => { if (state.response) exportJsonReport(state.response); },
    handleExportPdf: () => handleExportPdf(state),
    handleExportFeatures: (format: 'csv' | 'json') => { if (state.response) exportFeatures(state.response, format); },
    toggleBin: (bin: number) => toggleBin(state, runAnalyze, bin),
    applySuggested: () => applySuggested(state, runAnalyze),
    resetThresholds: () => resetThresholds(state, runAnalyze),
    handleSetBaseline: () => handleSetBaseline(state, runAnalyze),
  };
}
