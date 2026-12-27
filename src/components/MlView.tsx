/**
 * Purpose:         Show ML features, artifacts, pattern labels, and adaptive thresholds.
 * Requirement IDs: REQ-SURFACES, REQ-GOLDEN
 * Invariants:      Operator labels stay unchanged. Scoring stays in the Rust engine.
 * Failure Modes:   Missing engine data leaves empty ML cards. Model load errors stay local.
 */
import { useRef, type ChangeEvent } from 'react';
import { LongitudinalChart } from '../charts';
import { IconDots, IconDownload, IconInfo, IconLayers, IconTrend, IconUpload, IconWarn, IconWave } from '../icons';
import { badgeClass, fmtHour, fmtNum, fmtThr } from '../lib/format';
import type { AnalyzeResponse } from '../engine/types';

const FEATURE_ROWS: Array<[string, string]> = [
  ['cdi', 'Circadian Duration Index (0-1, lower = stronger consolidation)'],
  ['acrophaseHours', 'Circular mean activity time (hours, 0-24)'],
  ['resultantLengthR', 'Circular resultant length R (0-1, higher = more concentrated phase)'],
  ['interdailyStability', 'Interdaily stability IS (multi-day only)'],
  ['intradailyVariability', 'Intradaily variability IV (higher = more fragmented)'],
  ['bimodalityScore', 'Circadian time-domain bimodality (0-1; two bouts ≥ 6 h apart)'],
  ['peakCount', 'Number of distinct activity peaks in the circadian cycle'],
  ['autocorrelationPeak', 'Peak ClockLab-compatible autocorrelation in the 20-28 h range'],
  ['detectedPeriodHours', 'Period (hours) at the autocorrelation peak'],
  ['lowActivityNoiseRatio', 'Fraction of total activity removed by bottom 5% filtering'],
];

type MlProps = {
  response: AnalyzeResponse | null;
  nDays: number;
  resolution: number;
  strong: number;
  moderate: number;
  artifactsOn: boolean;
  excludedBins: number[];
  appliedNote: string;
  onExportFeatures: (format: 'csv' | 'json') => void;
  onArtifactsOn: (on: boolean) => void;
  onExcludeAll: () => void;
  onKeepAll: () => void;
  onToggleBin: (bin: number) => void;
  onLoadModel: (model: unknown, name: string) => void;
  onApplySuggested: () => void;
  onResetThresholds: () => void;
};

function FeatureCard({ response, artifactsOn }: { response: AnalyzeResponse | null; artifactsOn: boolean }) {
  const features = response?.ml?.features?.features || {};
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><IconWave /> Circadian Rhythm Features</h2>
        <span className="micro">{artifactsOn ? 'CLEANED SERIES' : 'RAW SERIES'}</span>
      </div>
      <table>
        <caption>Extracted circadian features</caption>
        <thead><tr><th>Feature</th><th className="r">Value</th><th>Meaning</th></tr></thead>
        <tbody>
          {FEATURE_ROWS.map(([key, meaning]) => {
            const raw = features[key];
            let display = fmtNum(raw, 3);
            if (key === 'acrophaseHours') display = fmtHour(raw);
            if (key === 'peakCount') display = fmtNum(raw, 3);
            if (raw == null) display = '-';
            return (
              <tr key={key}>
                <td className="f">{key}</td>
                <td className="v">{display}</td>
                <td className="m">{meaning}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function LongitudinalCard({ response, nDays, strong, moderate }: { response: AnalyzeResponse | null; nDays: number; strong: number; moderate: number }) {
  const longitudinal = response?.ml?.longitudinal;
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><IconTrend /> Longitudinal Recovery / Disruption</h2>
        <span className="micro">CUSUM · days 1-{nDays}</span>
      </div>
      <div className="long-body">
        {longitudinal?.ok ? (
          <>
            <div className="long-stats">
              <span className={`badge ${longitudinal.trend === 'recovery' ? 'b-info' : longitudinal.trend === 'disruption' ? 'b-bad' : 'b-warn'}`}>
                Trend: {longitudinal.trend}
              </span>
              <span className="mono">Slope {fmtNum(longitudinal.slope, 4)} CDI/day · {longitudinal.interpretation}</span>
            </div>
            <LongitudinalChart daily={longitudinal.daily} strong={strong} moderate={moderate} />
            <div className="daily">
              {(longitudinal.daily || []).map((d) => (
                <div key={d.dayNumber}><span>Day {d.dayNumber}</span><strong>{fmtNum(d.cdi, 3)}</strong></div>
              ))}
            </div>
            <div className="legend" style={{ justifyContent: 'flex-start', gap: 18, paddingTop: 8 }}>
              <span><i className="ln" />Daily CDI</span>
              <span><i className="guide" />Default thresholds 0.33 / 0.66</span>
            </div>
          </>
        ) : (
          <p className="cl-text">{longitudinal?.notice || 'Calculate a multi-day recording to track recovery / disruption.'}</p>
        )}
      </div>
    </section>
  );
}

function ArtifactTable({ response, excludedBins, onToggleBin }: { response: AnalyzeResponse | null; excludedBins: number[]; onToggleBin: (bin: number) => void }) {
  const flagged = (response?.ml?.artifacts?.bins || []).filter((b) => b.flagged);
  const binsPerDay = response?.cdi?.hourlyData?.length || 24;
  return (
    <div className="art-table">
      <table>
        <caption>Flagged artifact bins</caption>
        <thead>
          <tr>
            <th>Exclude</th><th>Bin</th><th>Day · Time</th><th>Kind</th>
            <th className="r">Activity</th><th className="r">MAD z</th><th className="r">IF score</th>
          </tr>
        </thead>
        <tbody>
          {flagged.map((b) => {
            const day = Math.floor(b.bin / binsPerDay) + 1;
            return (
              <tr key={b.bin}>
                <td>
                  <input type="checkbox" checked={excludedBins.includes(b.bin)} onChange={() => onToggleBin(b.bin)} aria-label={`Exclude bin ${b.bin}`} />
                </td>
                <td>{b.bin}</td>
                <td>{day} · {fmtHour(b.timestampHours)}</td>
                <td><span className="kind">{b.kind || 'anomaly'}</span></td>
                <td className="v">{fmtNum(b.activity, 1)}</td>
                <td className="v">{fmtNum(b.madScore, 2)}</td>
                <td className="v">{fmtNum(b.isolationScore, 2)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ArtifactCard(props: MlProps) {
  const { response, artifactsOn, excludedBins, resolution, onArtifactsOn, onExcludeAll, onKeepAll, onToggleBin } = props;
  const artifacts = response?.ml?.artifacts;
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><IconWarn /> Artifact Flags (opt-in)</h2>
        <label className="switch">
          <span>Detection</span>
          <input type="checkbox" aria-label="Enable artifact detection" checked={artifactsOn} onChange={(e) => onArtifactsOn(e.target.checked)} />
          <span className="track" aria-hidden="true" />
          <span className="state">{artifactsOn ? 'ON' : 'OFF'}</span>
        </label>
      </div>
      <div className="art-body">
        <p className="art-desc">
          Detect sensor spikes, cage-change bursts, and flatline dropouts <strong>before</strong> bottom 5% filtering.
          Unsupervised MAD + Isolation Forest (seeded, reproducible). Off by default so classic CDI is unchanged.
        </p>
        {!artifactsOn ? (
          <div className="art-off">
            Artifact detection is off. Classic CDI <span className="mono">{fmtNum(response?.cdi?.cdi)}</span> is reported unchanged. Turn detection on to review flagged bins.
          </div>
        ) : (
          <>
            <div className="art-stats">
              <div className="stat warn"><div className="n">{artifacts?.flaggedCount ?? 0}</div><div className="l">Flagged bins</div></div>
              <div className="stat"><div className="n">{fmtNum(response?.ml?.rawCdi?.cdi)}</div><div className="l">Raw CDI</div></div>
              <div className="stat">
                <div className="n">{fmtNum(response?.ml?.cleanedCdi?.cdi)}</div>
                <div className="l">Cleaned CDI <span className="delta">delta {fmtNum(response?.ml?.cdiDelta, 3)}</span></div>
              </div>
            </div>
            <div className="art-actions">
              <button className="btn btn-sm btn-cyan-outline" type="button" onClick={onExcludeAll}>Exclude all flagged</button>
              <button className="btn btn-sm" type="button" onClick={onKeepAll}>Keep all bins</button>
            </div>
            <p className="art-scroll-hint">Scroll sideways to see every flagged-bin column.</p>
            <ArtifactTable response={response} excludedBins={excludedBins} onToggleBin={onToggleBin} />
            <p className="art-foot">
              Resolution {resolution} min. Isolation Forest seed 42. Excluded bins are set to 0, then the usual bottom 5% filter and circular CDI run on the cleaned series.
            </p>
          </>
        )}
      </div>
    </section>
  );
}

function PatternCard({ response, onLoadModel }: { response: AnalyzeResponse | null; onLoadModel: (model: unknown, name: string) => void }) {
  const modelRef = useRef<HTMLInputElement | null>(null);
  const pattern = response?.ml?.pattern?.primary || response?.ml?.pattern?.unsupervised;
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><IconLayers /> Pattern Characterization</h2>
        <span className="micro">{pattern?.source || 'Unsupervised rules'}</span>
      </div>
      <div className="pat-body">
        <div className="pat-top">
          <span className={`badge ${badgeClass(pattern?.label)}`}>{pattern?.label || '-'}</span>
          <span className="pat-conf">
            {pattern ? `${Math.round((pattern.confidence || 0) * 100)}% algorithmic confidence · ${pattern.source}` : 'Calculate CDI first'}
          </span>
        </div>
        <ul className="rationale">
          {(pattern?.rationale || []).map((line) => <li key={line}>{line}</li>)}
        </ul>
        <p className="disclaimer">{pattern?.disclaimer}</p>
        <div className="model-row">
          <p>
            <strong>Supervised model (optional)</strong>
            JSON tree ensemble or logistic-regression weights from <span className="mono">ml/train_classifier.py</span>.
          </p>
          <button className="btn btn-sm" type="button" onClick={() => modelRef.current?.click()}>
            <IconUpload /> Load Supervised Model JSON
          </button>
          <input
            ref={modelRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                try {
                  onLoadModel(JSON.parse(String(reader.result)), file.name);
                } catch (err) {
                  onLoadModel(null, err instanceof Error ? err.message : String(err));
                }
              };
              reader.readAsText(file);
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </section>
  );
}

function ClusteringCard({ response, appliedNote, onApplySuggested, onResetThresholds }: {
  response: AnalyzeResponse | null;
  appliedNote: string;
  onApplySuggested: () => void;
  onResetThresholds: () => void;
}) {
  const clustering = response?.ml?.clustering;
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title"><IconDots /> Adaptive Thresholds (k-means, k=3)</h2>
        <span className="micro">Per-day feature vectors</span>
      </div>
      <div className="cl-body">
        {clustering?.ok ? (
          <p className="cl-text">
            Suggested custom thresholds from {clustering.sampleSize}-day/subject feature vectors:{' '}
            <strong>strong ≤ {fmtThr(clustering.suggested?.strong ?? 0)}</strong>,{' '}
            <strong>moderate ≤ {fmtThr(clustering.suggested?.moderate ?? 0)}</strong>
            {' '}(constraint 0 &lt; strong &lt; moderate ≤ 1).
          </p>
        ) : (
          <p className="cl-text">{clustering?.notice || 'Need at least 3 days to suggest thresholds.'}</p>
        )}
        <div className="clusters">
          {(clustering?.clusters || []).map((c) => (
            <div className="cluster" key={c.name}>
              <span className={`badge ${badgeClass(c.name)}`}>{c.name}</span>
              <div className="n">n={c.count} · mean CDI={fmtNum(c.meanCdi, 3)}</div>
            </div>
          ))}
        </div>
        <div className="cl-actions">
          <button className="btn btn-sm btn-primary" type="button" disabled={!clustering?.ok} onClick={onApplySuggested}>Apply Suggested Thresholds</button>
          <button className="btn btn-sm" type="button" onClick={onResetThresholds}>Reset defaults</button>
          <span className="applied" role="status">{appliedNote}</span>
        </div>
      </div>
    </section>
  );
}

export function MlView(props: MlProps) {
  const { response, nDays, strong, moderate, artifactsOn, appliedNote, onExportFeatures, onLoadModel, onApplySuggested, onResetThresholds } = props;
  return (
    <section role="tabpanel" aria-label="ML and pattern analysis">
      <div className="workspace">
        <div className="ws-head">
          <div>
            <h1>ML &amp; Pattern Analysis</h1>
            <p className="sub">Offline unsupervised modules. Labels are algorithmic, not a clinical diagnosis.</p>
          </div>
          <div className="ws-actions">
            <button className="btn btn-sm" type="button" onClick={() => onExportFeatures('csv')}><IconDownload /> Export CSV</button>
            <button className="btn btn-sm" type="button" onClick={() => onExportFeatures('json')}><IconDownload /> Export JSON</button>
          </div>
        </div>
        <div className="schema-note" role="note">
          <IconInfo />
          <span>Feature schema v1.0 · compatible with <code>ml/train_classifier.py</code>. Load a trained JSON model below once labeled lab data is available.</span>
        </div>
        <div className="ml-grid">
          <div className="ml-col">
            <FeatureCard response={response} artifactsOn={artifactsOn} />
            <LongitudinalCard response={response} nDays={nDays} strong={strong} moderate={moderate} />
          </div>
          <div className="ml-col">
            <ArtifactCard {...props} />
            <PatternCard response={response} onLoadModel={onLoadModel} />
            <ClusteringCard response={response} appliedNote={appliedNote} onApplySuggested={onApplySuggested} onResetThresholds={onResetThresholds} />
          </div>
        </div>
      </div>
    </section>
  );
}
