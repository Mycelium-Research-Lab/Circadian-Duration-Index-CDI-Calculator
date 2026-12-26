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

export function useCalculatorSession() {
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

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cdi-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!settingHelp) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingHelp(null);
    };
    const onPointer = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('[data-setting-info]')) return;
      setSettingHelp(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('mousedown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [settingHelp]);

  const weakDisplay = useMemo(() => fmtThr(moderate + 0.01), [moderate]);
  const modLow = useMemo(() => fmtThr(strong + 0.01), [strong]);

  const commitThreshold = (name: string, raw: string, setter: (n: number) => void, setDraft: (s: string) => void) => {
    const result = commitThresholdValue(name, raw, strong, moderate);
    if (!result) return;
    if ('error' in result) {
      setThresholdError(result.error);
      return;
    }
    setThresholdError('');
    setter(result.value);
    setDraft(fmtThr(result.value));
  };

  const runAnalyze = useCallback(async (overrides: AnalyzeRequest & {
    strong?: number;
    moderate?: number;
    phaseShift?: boolean;
    autoShift?: boolean;
    autoNon24?: boolean;
    customPeriod?: boolean;
    artifactsOn?: boolean;
  } = {}) => {
    setBusy(true);
    try {
      const request: AnalyzeRequest = {
        csvText: overrides.csvText ?? csvData,
        manualText: overrides.manualText ?? manualData,
        inputKind: overrides.inputKind ?? inputKind,
        loadSample: overrides.loadSample ?? false,
        strongThreshold: overrides.strong ?? strong,
        moderateThreshold: overrides.moderate ?? moderate,
        enablePeriodLengthening: phaseShiftLockedRef.current
          ? (overrides.phaseShift ?? phaseShift)
          : overrides.phaseShift,
        autoCalculateShift: overrides.autoShift ?? autoShift,
        autoNon24Period: overrides.autoNon24 ?? autoNon24,
        enableCustomPeriod: (overrides.autoNon24 ?? autoNon24) && (overrides.customPeriod ?? periodOverride),
        periodHours: overrides.periodHours ?? periodHours,
        artifactDetectionEnabled: overrides.artifactsOn ?? artifactsOn,
        excludedBins: overrides.excludedBins ?? excludedBins,
        supervisedModel: overrides.supervisedModel ?? supervisedModel,
        seed: 42,
        activity: overrides.activity,
      };
      const result = await analyzeActivity(request);
      setResponse(result);
      if (!phaseShiftLockedRef.current) {
        setPhaseShift(Boolean(result.phaseShiftApplied));
        setPhaseShiftAutoNote(Boolean(result.phaseShiftAuto));
      }
      const settings = currentSettings(overrides.strong ?? strong, overrides.moderate ?? moderate, periodHours, autoNon24, phaseShift, artifactsOn);
      if (baseline) {
        try {
          setComparison(await compareBaseline(result, baseline, settings));
        } catch {
          setComparison(null);
        }
      }
      const cdi = result.cdi?.cdi;
      const cons = consolidationShort(result.cdi?.consolidation);
      setToast(`CDI ${fmtNum(cdi)} (${cons}) · ${engineMode() === 'tauri' ? 'local Rust engine' : 'WASM engine'}`);
      return result;
    } catch (err) {
      const banner = operatorError(err, 'Scoring failed');
      setErrorBanner(banner);
      setToast(banner);
      throw err;
    } finally {
      setBusy(false);
    }
  }, [csvData, manualData, inputKind, strong, moderate, phaseShift, autoShift, autoNon24, periodOverride, periodHours, artifactsOn, excludedBins, supervisedModel, baseline]);

  useEffect(() => {
    runAnalyze({ loadSample: false, csvText: SAMPLE_CSV, inputKind: 'csv' }).catch(() => {});
    loadStoredBaselineAsync().then((record) => { if (record) setBaseline(record); }).catch(() => {});
    // initial sample calculation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cdi = response?.cdi;
  const ml = response?.ml;
  const artifacts = ml?.artifacts;
  const flagged = (artifacts?.bins || []).filter((b) => b.flagged);
  const nDays = response?.nDays || 1;
  const resolution = response?.resolution || 60;
  const detected = response?.detectedPeriod;
  const periodMode = response?.periodMode || 'default';
  const usedPeriod = response?.periodHours ?? 24;
  const periodStatusLine = buildPeriodStatus({ detected, autoNon24, periodOverride, periodHours, periodMode, usedPeriod });

  const envMeta = response
    ? `SESSION ${sessionId} · ${nDays} day${nDays > 1 ? 's' : ''} × ${cdi?.hourlyData?.length || '-'} bins · ${resolution} min resolution · seed 42`
    : `SESSION ${sessionId} · local Rust engine`;

  const unlockPhaseShift = () => {
    phaseShiftLockedRef.current = false;
    setPhaseShift(false);
    setPhaseShiftAutoNote(false);
  };

  const handleFile = (file?: File) => {
    if (!file) return;
    const name = file.name.toLowerCase();
    if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
      void handleWorkbook(file);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      unlockPhaseShift();
      setCsvData(String(reader.result));
      setInputKind('csv');
      setToast(`Loaded ${file.name}`);
    };
    reader.readAsText(file);
  };

  const scoreOpts = { strong, moderate, periodHours, autoNon24, phaseShift, artifactsOn, baseline };

  const handleWorkbook = async (file?: File) => {
    if (!file) return;
    try {
      const scored = await scoreWorkbookFile({ ...scoreOpts, file, cohortMode: intakeMode === 'cohort' });
      if (scored.kind === 'cohort') {
        setCohort(scored.cohort);
        setTab('cohort');
        setErrorBanner('');
        setToast(`Cohort scored · ${scored.cohort.rows.length} subjects`);
        return;
      }
      unlockPhaseShift();
      await runAnalyze({ activity: scored.activity, inputKind: 'activity', csvText: undefined, manualText: undefined });
      setToast(`Loaded ${file.name}`);
    } catch (err) {
      const banner = intakeFailure(err, 'Workbook parse failed');
      setErrorBanner(banner);
      setToast(banner);
    }
  };

  const handleCohortFiles = async (files: File[]) => {
    try {
      const result = await scoreCohortFileSet({ ...scoreOpts, files });
      setCohort(result);
      setTab('cohort');
      setErrorBanner('');
      setToast(`Cohort scored · ${result.rows.length} subjects`);
    } catch (err) {
      const banner = intakeFailure(err, 'Cohort score failed');
      setErrorBanner(banner);
      setToast(banner);
    }
  };

  const handleExportReport = () => {
    if (!response) return;
    exportJsonReport(response);
  };

  const handleExportPdf = async () => {
    try {
      await exportPdfReport({ response, cohort, baseline, comparison });
    } catch (err) {
      const banner = operatorError(err, 'PDF export failed');
      setErrorBanner(banner);
      setToast(banner);
    }
  };

  const handleExportFeatures = (format: 'csv' | 'json') => {
    if (!response) return;
    exportFeatures(response, format);
  };

  const toggleBin = (bin: number) => {
    const next = excludedBins.includes(bin)
      ? excludedBins.filter((b) => b !== bin)
      : [...excludedBins, bin].sort((a, b) => a - b);
    setExcludedBins(next);
    runAnalyze({ artifactsOn: true, excludedBins: next }).catch(() => {});
  };

  const applySuggested = () => {
    const s = response?.ml?.clustering?.suggested?.strong;
    const m = response?.ml?.clustering?.suggested?.moderate;
    if (s == null || m == null) return;
    setStrong(s);
    setModerate(m);
    setStrongDraft(fmtThr(s));
    setModDraft(fmtThr(m));
    setAppliedNote(`Applied ${fmtThr(s)} / ${fmtThr(m)}`);
    runAnalyze({ strong: s, moderate: m }).catch(() => {});
  };

  const resetThresholds = () => {
    setStrong(0.33);
    setModerate(0.66);
    setStrongDraft('0.33');
    setModDraft('0.66');
    setAppliedNote('');
    runAnalyze({ strong: 0.33, moderate: 0.66 }).catch(() => {});
  };

  const handleSetBaseline = () => {
    runAnalyze().then((r) => {
      if (!r) return;
      if (baseline && !window.confirm('Replace the stored baseline? This replaces the one active baseline.')) return;
      const record = baselineFromResponse(r, currentSettings(strong, moderate, periodHours, autoNon24, phaseShift, artifactsOn));
      const saved = saveStoredBaseline(record);
      setBaseline(record);
      setToast(saved ? `Baseline set · CDI ${fmtNum(r.cdi?.cdi)}` : 'Baseline was not saved. Scoring still ran. Export still works.');
    }).catch(() => {});
  };

  return {
    theme, setTheme, tab, setTab, inputKind, setInputKind, intakeMode, setIntakeMode,
    csvData, setCsvData, manualData, setManualData, phaseShift, setPhaseShift, autoShift, setAutoShift,
    autoNon24, setAutoNon24, periodOverride, setPeriodOverride, periodHours, setPeriodHours, strongDraft, setStrongDraft,
    modDraft, setModDraft, strong, setStrong, moderate, setModerate, thresholdError, artifactsOn, excludedBins,
    response, setResponse, toast, setToast, errorBanner, busy, appliedNote, phaseShiftAutoNote,
    settingHelp, setSettingHelp, baseline, setBaseline, comparison, setComparison, cohort, setCohort, setPhaseShiftAutoNote,
    fileRef, phaseShiftLockedRef, weakDisplay, modLow, commitThreshold, runAnalyze,
    nDays, resolution, detected, periodStatusLine, envMeta, unlockPhaseShift, handleFile,
    handleWorkbook, handleCohortFiles, handleExportReport, handleExportPdf, handleExportFeatures,
    toggleBin, applySuggested, resetThresholds, handleSetBaseline, artifacts, flagged, setArtifactsOn, setExcludedBins, setSupervisedModel,
  };
}
