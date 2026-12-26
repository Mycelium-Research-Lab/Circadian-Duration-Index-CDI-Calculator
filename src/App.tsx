import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analyzeActivity, APP_VERSION, compareBaseline, engineMode, parseWorkbook, scoreCohort } from './engine';
import type { AnalyzeRequest, AnalyzeResponse, BaselineCompare, BaselineRecord, CohortResult } from './engine/types';
import { IconBars, IconMoon, IconNet, IconSun } from './icons';
import cdiMark from './assets/cdi-mark.png';
import { SAMPLE_CSV } from './sample';
import { consolidationShort, fmtNum, fmtThr, sessionStamp } from './lib/format';
import { exportFeatures, exportJsonReport, exportPdfReport } from './lib/exports';
import { baselineFromResponse, commitThresholdValue, currentSettings, periodStatusLine as buildPeriodStatus } from './lib/session';
import { IntakePanel } from './components/IntakePanel';
import { SettingsPanel } from './components/SettingsPanel';
import { ResultsView } from './components/ResultsView';
import { MlView } from './components/MlView';
import { ReportActions } from './components/ReportActions';
import { CohortView } from './components/CohortView';
import { BaselinePanel } from './components/BaselinePanel';
import { exportBaselineFile, importBaselineFile, loadStoredBaseline, saveStoredBaseline } from './persistence/baselineStore';

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('cdi-theme') || 'daylight');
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
      setToast(err instanceof Error ? err.message : String(err));
      throw err;
    } finally {
      setBusy(false);
    }
  }, [csvData, manualData, inputKind, strong, moderate, phaseShift, autoShift, autoNon24, periodOverride, periodHours, artifactsOn, excludedBins, supervisedModel, baseline]);

  useEffect(() => {
    runAnalyze({ loadSample: false, csvText: SAMPLE_CSV, inputKind: 'csv' }).catch(() => {});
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
    ? `SESSION ${sessionStamp()} · ${nDays} day${nDays > 1 ? 's' : ''} × ${cdi?.hourlyData?.length || '-'} bins · ${resolution} min resolution · seed 42`
    : `SESSION ${sessionStamp()} · local Rust engine`;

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

  const handleWorkbook = async (file?: File) => {
    if (!file) return;
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const parsed = await parseWorkbook(Array.from(buf), intakeMode === 'cohort' ? undefined : 'single', file.name.replace(/\.[^.]+$/, '')) as {
        subjects?: Array<{ subjectId: string; activity: number[] }>;
        skipped?: Array<{ subjectId: string; reason: string }>;
      };
      if (intakeMode === 'cohort') {
        const result = await scoreCohort({
          subjects: parsed.subjects || [],
          skipped: parsed.skipped || [],
          settings: currentSettings(strong, moderate, periodHours, autoNon24, phaseShift, artifactsOn),
          baseline,
        });
        setCohort(result);
        setTab('cohort');
        setToast(`Cohort scored · ${result.rows.length} subjects`);
        return;
      }
      const series = parsed.subjects?.[0]?.activity;
      if (!series) throw new Error('Workbook did not yield a subject activity series');
      unlockPhaseShift();
      await runAnalyze({ activity: series, inputKind: 'activity', csvText: undefined, manualText: undefined });
      setToast(`Loaded ${file.name}`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : String(err));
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
      setToast(err instanceof Error ? err.message : 'PDF export failed');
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

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="command-bar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <img src={cdiMark} alt="" width="40" height="40" />
          </div>
          <div className="brand-text">
            <span className="brand-kicker">Mycelium Research Lab · Chronobiology</span>
            <span className="brand-title">Circadian Duration Index (CDI) Calculator</span>
            <span className="brand-credit">Tool created by Joey Taylor | Methodology by Dr. Melissa E. Richardson PhD</span>
          </div>
        </div>
        <nav className="nav-tabs" role="tablist" aria-label="Results views">
          <button className="nav-tab" type="button" role="tab" aria-selected={tab === 'results'} onClick={() => setTab('results')}>
            <IconBars /> CDI Results
          </button>
          <button className="nav-tab" type="button" role="tab" aria-selected={tab === 'ml'} onClick={() => setTab('ml')}>
            <IconNet /> ML &amp; Pattern Analysis
          </button>
          <button className="nav-tab" type="button" role="tab" aria-selected={tab === 'cohort'} onClick={() => setTab('cohort')}>
            Cohort
          </button>
        </nav>
        <div className="tools">
          <span className="status-chip" title="Runs fully offline">
            <span className="mono">v{APP_VERSION}</span>
            <span className="sep">·</span>
            <span className="dot" aria-hidden="true" />
            <span>OFFLINE-READY</span>
          </span>
          <div className="theme-switch" role="group" aria-label="Theme">
            <button className="theme-opt" type="button" aria-pressed={theme === 'daylight'} aria-label="Daylight Technical" title="Daylight Technical" onClick={() => setTheme('daylight')}>
              <IconSun />
            </button>
            <button className="theme-opt" type="button" aria-pressed={theme === 'command-dark'} aria-label="Command Dark" title="Command Dark" onClick={() => setTheme('command-dark')}>
              <IconMoon />
            </button>
          </div>
        </div>
      </header>

      <div className="env-strip" role="note" aria-label="Environment and data status">
        <div className="env-left">
          <span className="env-tag">RESEARCH WORKBENCH · OFFLINE-READY · LOCAL RUST ENGINE</span>
          <span className="env-meta">{envMeta}</span>
        </div>
        <ReportActions onPrint={() => window.print()} onExportReport={handleExportReport} onExportPdf={handleExportPdf} />
      </div>

      <main className="layout" id="main">
        <aside className="sidebar" aria-label="Data input and calibration">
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
            intakeMode={intakeMode}
            setIntakeMode={setIntakeMode}
          />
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
              localStorage.removeItem('cdi.baseline.v1');
              setBaseline(null);
              setComparison(null);
            }}
          />
        </aside>

        <div className="workspace">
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
      </main>
      <div className="footer-note">
        <span>Circadian Duration Index (CDI) Calculator v{APP_VERSION} · Tool created by Joey Taylor | Methodology by Dr. Melissa E. Richardson PhD</span>
        <span className="mono">Mycelium UI · Dark Slate + Orbital Cyan · {engineMode() === 'tauri' ? 'Tauri v2' : 'browser WASM'}</span>
      </div>
    </>
  );
}
