/**
 * Purpose:         SettingsPanel UI module for CDI Calculator V5.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Operator labels use the V5 glossary. Scoring stays in the Rust engine.
 * Failure Modes:   Missing engine data leaves empty or prior UI state. No network calls.
 */
import { SettingInfoButton, SettingInfoPanel } from './SettingHelp';
import { IconDb, IconInfo } from '../icons';
import { fmtThr } from '../lib/format';
import type { AnalyzeResponse } from '../engine/types';

export function SettingsPanel({
  response,
  nDays,
  resolution,
  phaseShift,
  autoShift,
  autoNon24,
  periodOverride,
  periodHours,
  phaseShiftAutoNote,
  settingHelp,
  detected,
  periodStatusLine,
  strongDraft,
  modDraft,
  weakDisplay,
  modLow,
  onToggleHelp,
  onPhaseShift,
  onAutoShift,
  onAutoNon24,
  onPeriodHours,
  onPeriodBlur,
  onManualOverride,
  onUseAuto,
  onStrongDraft,
  onModDraft,
  onCommitStrong,
  onCommitMod,
}: {
  response: AnalyzeResponse | null;
  nDays: number;
  resolution: number;
  phaseShift: boolean;
  autoShift: boolean;
  autoNon24: boolean;
  periodOverride: boolean;
  periodHours: number;
  phaseShiftAutoNote: boolean;
  settingHelp: string | null;
  detected: AnalyzeResponse['detectedPeriod'];
  periodStatusLine: string;
  strongDraft: string;
  modDraft: string;
  weakDisplay: string;
  modLow: string;
  onToggleHelp: (id: string) => void;
  onPhaseShift: (on: boolean) => void;
  onAutoShift: (on: boolean) => void;
  onAutoNon24: (on: boolean) => void;
  onPeriodHours: (n: number) => void;
  onPeriodBlur: (raw: string) => void;
  onManualOverride: () => void;
  onUseAuto: () => void;
  onStrongDraft: (v: string) => void;
  onModDraft: (v: string) => void;
  onCommitStrong: (v: string) => void;
  onCommitMod: (v: string) => void;
}) {
  return (
    <>
      <section className="card card-pad">
        <h2 className="card-title"><IconDb /> Data Input</h2>
        <div className="meta-list">
          <div className="meta-pill">
            <i className="sq" /><span className="k">Time resolution</span>
            <span className="v">{resolution} min</span>
            <span className="d">Auto-detected from data structure</span>
          </div>
          <div className="meta-pill">
            <i className="sq" /><span className="k">Auto-detected days</span>
            <span className="v">{nDays} day{nDays === 1 ? '' : 's'}</span>
            <span className="d">Supports 1-14 days · from data structure</span>
          </div>
          <div className="meta-pill">
            <i className="sq" /><span className="k">Multi-day data detected</span>
            <span className="v">{nDays > 1 ? 'Averaged' : 'Single day'}</span>
            <span className="d">{nDays > 1 ? 'Data will be averaged across multiple days' : 'Processing a single circadian cycle'}</span>
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <div className="opt">
            <div className="opt-head">
              <label className="check">
                <input type="checkbox" checked={phaseShift} onChange={(e) => onPhaseShift(e.target.checked)} />
                <span>Enable phase shift per day</span>
              </label>
              <SettingInfoButton id="phase-shift" label="Enable phase shift per day" openId={settingHelp} onToggle={onToggleHelp} />
            </div>
            <SettingInfoPanel id="phase-shift" label="Enable phase shift per day" openId={settingHelp}>
              <p>
                Free-running animals in constant conditions (for example DD, constant darkness) often have a
                circadian period slightly shorter or longer than 24 hours. Their active phase therefore drifts
                earlier or later each day.
              </p>
              <p>
                Enabling this setting rotates each day's activity by that daily drift (delta phi = tau - 24 h) before
                averaging the 24-hour distribution, so the consolidated activity window stays aligned instead of
                smearing across hours.
              </p>
              <p>
                It auto-enables when high-confidence non-24h period detection kicks in, and you can always turn it
                on or off by hand.
              </p>
            </SettingInfoPanel>
            <p className="hint">Aligns data for free-running circadian rhythms (non-24h periods)</p>
            {phaseShiftAutoNote && (
              <p className="hint auto-note">Auto-enabled for high-confidence non-24h period</p>
            )}
            {phaseShift && (
              <div className="sub">
                <label className="check">
                  <input type="checkbox" checked={autoShift} onChange={(e) => onAutoShift(e.target.checked)} />
                  <span style={{ fontWeight: 400 }}>Auto-calculate from period (delta phi = tau - 24h)</span>
                </label>
              </div>
            )}
          </div>
          <div className="opt">
            <div className="opt-head">
              <label className="check">
                <input type="checkbox" checked={autoNon24} onChange={(e) => onAutoNon24(e.target.checked)} />
                <span>Auto non-24h circadian period</span>
              </label>
              <SettingInfoButton id="auto-non24" label="Auto non-24h circadian period" openId={settingHelp} onToggle={onToggleHelp} />
            </div>
            <SettingInfoPanel id="auto-non24" label="Auto non-24h circadian period" openId={settingHelp}>
              <p>
                When ON, the calculator runs ClockLab-style period detection across the recording and automatically
                applies the detected circadian period (tau) when confidence is high: r ≥ 0.70 and at least 3 days of
                data. Otherwise it falls back to 24.0 h.
              </p>
              <p>
                When OFF, the calculation is locked to 24.0 h. Turn this on for free-running or non-24h recordings;
                turn it off when you want a strict 24-hour clock. With it ON, a manual 20-28 h override is still
                available if you need to set tau yourself.
              </p>
            </SettingInfoPanel>
            <p className="hint">On: ClockLab tau if r ≥ 0.70 and ≥ 3 days, else 24.0h. Off locks 24.0h.</p>
          </div>
        </div>
        <div className="period-callout">
          <div className="row">
            <span className="lbl">Detected Period</span>
            <span className="val">{detected ? `${Number(detected.period).toFixed(1)}h` : '-'}</span>
          </div>
          <div className="sub">{periodStatusLine}</div>
          <div className="src">ClockLab-compatible autocorrelation · 20-28 h · auto-applied only if r ≥ 0.70 and ≥ 3 days</div>
          {autoNon24 && (
            <div className="override">
              {periodOverride ? (
                <>
                  <label htmlFor="period-input">Manual override</label>
                  <input
                    className="field field-sm"
                    id="period-input"
                    type="number"
                    min="20"
                    max="28"
                    step="0.1"
                    value={periodHours}
                    aria-label="Manual period hours"
                    onChange={(e) => onPeriodHours(Number(e.target.value))}
                    onBlur={(e) => onPeriodBlur(e.target.value)}
                  />
                  <span className="hint" style={{ margin: 0 }}>20-28 h</span>
                  <button type="button" className="linkish" onClick={onUseAuto}>Use auto</button>
                </>
              ) : (
                <button type="button" className="linkish" onClick={onManualOverride}>Manual override</button>
              )}
            </div>
          )}
        </div>
      </section>
      <section className="card card-pad" data-testid="cdi-interpretation">
        <h2 className="card-title"><IconInfo /> CDI Interpretation</h2>
        <div className="scale">
          <div className="scale-row">
            <span className="badge b-ok">Strong</span>
            <span className="op"><span>≤</span></span>
            <input className="thr" data-testid="thr-strong" type="text" inputMode="decimal" value={strongDraft} aria-label="Strong threshold" onChange={(e) => onStrongDraft(e.target.value)} onBlur={(e) => onCommitStrong(e.target.value)} />
            <span className="desc">Strong consolidation</span>
          </div>
          <div className="scale-row">
            <span className="badge b-warn">Moderate</span>
            <span className="op"><span>{modLow}</span><span>-</span></span>
            <input className="thr" data-testid="thr-mod" type="text" inputMode="decimal" value={modDraft} aria-label="Moderate threshold" onChange={(e) => onModDraft(e.target.value)} onBlur={(e) => onCommitMod(e.target.value)} />
            <span className="desc">Moderate consolidation</span>
          </div>
          <div className="scale-row">
            <span className="badge b-bad">Weak</span>
            <span className="op"><span>≥</span></span>
            <input className="thr" data-testid="thr-weak" type="text" value={weakDisplay} readOnly aria-label="Weak threshold (derived)" />
            <span className="desc">Weak/absent consolidation</span>
          </div>
        </div>
        <p className="scale-note"><strong>Click threshold values to edit.</strong> Valid range: 0.0001-1.0000 (max 4 decimals). Lower CDI = stronger consolidation. Type the Strong and Moderate cutoffs for this study.</p>
        <span hidden>{fmtThr(response?.thresholds.strong ?? 0.33)}</span>
      </section>
    </>
  );
}
