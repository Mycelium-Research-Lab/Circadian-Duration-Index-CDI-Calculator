/**
 * Purpose:         Show the CDI score, KPI row, baseline comparison, and activity charts.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Operator labels use the V5 glossary. Scoring stays in the Rust engine.
 * Failure Modes:   Missing engine data leaves empty KPI values. Charts keep reserved space.
 */
import { ActivityBars, CumulativeChart } from '../charts';
import { IconDownload } from '../icons';
import { badgeClass, consolidationShort, fmtNum } from '../lib/format';
import type { AnalyzeResponse, BaselineCompare, BaselineRecord, CdiResult } from '../engine/types';

function ResultsHead({ nDays, onExport }: { nDays: number; onExport: () => void }) {
  return (
    <div className="ws-head">
      <div>
        <h1>CDI Results</h1>
        <p className="sub">
          Circular 95% activity window{nDays > 1 ? ` on the ${nDays}-day averaged profile` : ''} · bottom 5% filter applied
        </p>
      </div>
      <div className="ws-actions">
        <span className="badge b-info">{nDays > 1 ? `Averaged · ${nDays} days` : 'Single day'}</span>
        <button className="btn btn-sm" type="button" onClick={onExport}><IconDownload /> Export</button>
      </div>
    </div>
  );
}

function KpiGrid({ cdi, resolution }: { cdi: CdiResult | undefined; resolution: number }) {
  const kpiClass = cdi ? (cdi.consolidation === 'Strong' ? '' : cdi.consolidation === 'Moderate' ? '' : 'k-bad') : '';
  const kpiBadge = consolidationShort(cdi?.consolidation);
  return (
    <div className="kpis">
      <div className={`kpi ${kpiClass}`}>
        <div className="lbl">
          <span className="micro">CDI Score</span>
          <span className={`badge ${badgeClass(kpiBadge)}`}>{kpiBadge}</span>
        </div>
        <div className="val">{cdi ? fmtNum(cdi.cdi, 3) : '-'}</div>
        <div className="foot">{cdi ? `${cdi.binsTo95Percent} of ${cdi.hourlyData?.length || 0} bins · lower = stronger` : 'Calculate to score'}</div>
      </div>
      <div className="kpi">
        <div className="lbl"><span className="micro">Time to 95% Activity</span></div>
        <div className="val">{cdi ? Math.round(cdi.hoursTo95Percent) : '-'}{cdi && <small>hrs</small>}</div>
        <div className="foot">{cdi ? `${cdi.binsTo95Percent} bins at ${resolution} min resolution` : '-'}</div>
      </div>
      <div className="kpi">
        <div className="lbl"><span className="micro">Activity Onset · 95% Range</span></div>
        <div className="val">{cdi?.timeRange95Percent?.startTimeFormatted || '-'}</div>
        <div className="foot">
          {cdi?.timeRange95Percent
            ? `${cdi.timeRange95Percent.startTimeFormatted} - ${cdi.timeRange95Percent.endTimeFormatted} · ${Math.round(cdi.timeRange95Percent.duration)}h duration`
            : '-'}
        </div>
      </div>
      <div className="kpi">
        <div className="lbl"><span className="micro">Filtered Total Activity</span></div>
        <div className="val">{cdi ? fmtNum(cdi.filter?.filteredTotal, 1) : '-'}</div>
        <div className="foot">
          {cdi ? `Raw ${fmtNum(cdi.totalActivity, 1)} · bottom 5% ≤ ${fmtNum(cdi.filter?.threshold, 0)} removed` : '-'}
        </div>
      </div>
    </div>
  );
}

function BaselineCompareCard({ baseline, comparison }: { baseline?: BaselineRecord | null; comparison?: BaselineCompare | null }) {
  if (!baseline || !comparison) return null;
  return (
    <section className="card card-pad" aria-label="Baseline comparison">
      <h2 className="card-title">Baseline comparison</h2>
      <p className="sub">
        Baseline CDI {fmtNum(baseline.result.cdi)} · delta {fmtNum(comparison.deltaCdi, 3)} ·
        period delta {fmtNum(comparison.deltaPeriodHours, 2)} h
      </p>
      <p>
        <span className={`badge ${comparison.drift ? 'b-warn' : 'b-ok'}`}>{comparison.drift ? 'Drift' : 'No drift'}</span>
        {comparison.settingsMismatch && <span className="badge b-warn">Settings mismatch</span>}
      </p>
    </section>
  );
}

function ActivityChartCard({ cdi, nDays }: { cdi: CdiResult | undefined; nDays: number }) {
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">24-Hour Activity Distribution</h2>
        <span className="micro">{nDays > 1 ? `Hourly bins · averaged across ${nDays} days` : 'Activity bins'}</span>
      </div>
      <p className="chart-scroll-hint">Scroll sideways to read the full chart labels.</p>
      <div className="chart-wrap">
        <ActivityBars hourly={cdi?.hourlyData} onsetLabel={cdi?.timeRange95Percent?.startTimeFormatted} />
      </div>
      <div className="legend">
        <span><i style={{ background: 'var(--bar-in)' }} />Inside 95% window</span>
        <span><i style={{ background: 'var(--bar-out)', borderColor: 'var(--bar-out-stroke)' }} />Outside 95% window</span>
      </div>
    </section>
  );
}

function CumulativeChartCard({ cdi }: { cdi: CdiResult | undefined }) {
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">Cumulative Activity (95% Threshold)</h2>
        <span className="micro">Cumulative % of total activity by time bin</span>
      </div>
      <p className="chart-scroll-hint">Scroll sideways to read the full chart labels.</p>
      <div className="chart-wrap">
        <CumulativeChart hourly={cdi?.hourlyData} />
      </div>
      <div className="legend">
        <span><i className="ln" />Cumulative activity</span>
        <span><i className="dash" />95% threshold</span>
      </div>
    </section>
  );
}

export function ResultsView({
  response, nDays, resolution, onExport, baseline, comparison,
}: {
  response: AnalyzeResponse | null;
  nDays: number;
  resolution: number;
  onExport: () => void;
  baseline?: BaselineRecord | null;
  comparison?: BaselineCompare | null;
}) {
  const cdi = response?.cdi ?? undefined;
  return (
    <section role="tabpanel" aria-label="CDI Results">
      <div className="workspace">
        <ResultsHead nDays={nDays} onExport={onExport} />
        {!response && (
          <p className="sub" aria-busy="true">Loading the sample score. Charts keep this space reserved until CDI is ready.</p>
        )}
        <KpiGrid cdi={cdi} resolution={resolution} />
        <BaselineCompareCard baseline={baseline} comparison={comparison} />
        <ActivityChartCard cdi={cdi} nDays={nDays} />
        <CumulativeChartCard cdi={cdi} />
      </div>
    </section>
  );
}
