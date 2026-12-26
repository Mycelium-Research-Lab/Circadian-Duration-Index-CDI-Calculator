/**
 * Purpose:         Build baseline records, threshold commits, and period status lines.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Threshold commits reject inverted Strong and Moderate values.
 * Failure Modes:   Invalid threshold text returns an error string. Prior thresholds stay.
 */
import { APP_VERSION } from '../engine';
import type { AnalyzeResponse, BaselineRecord } from '../engine/types';
import { fmtNum } from './format';

export function currentSettings(
  strong: number,
  moderate: number,
  periodHours: number,
  autoNon24: boolean,
  phaseShift: boolean,
  artifactsOn: boolean,
): BaselineRecord['settings'] {
  return {
    strongThreshold: strong,
    moderateThreshold: moderate,
    periodHours: autoNon24 ? periodHours : 24,
    autoNon24Period: autoNon24,
    enablePeriodLengthening: phaseShift,
    artifactsOn,
  };
}

export function baselineFromResponse(response: AnalyzeResponse, settings: BaselineRecord['settings']): BaselineRecord {
  return {
    schemaVersion: '1',
    appVersion: APP_VERSION,
    savedAt: new Date().toISOString(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'local',
    settings,
    result: {
      cdi: response.cdi?.cdi ?? 0,
      periodHours: response.periodHours,
      consolidation: response.cdi?.consolidation ?? 'Weak/Absent',
    },
    ml: {
      patternPrimary: response.ml?.pattern?.primary?.label ?? response.ml?.pattern?.unsupervised?.label ?? null,
      features: response.ml?.features?.features ?? null,
    },
  };
}

export function commitThresholdValue(
  name: string,
  raw: string,
  strong: number,
  moderate: number,
): { error: string } | { value: number } | null {
  if (raw === '') return null;
  const num = parseFloat(raw);
  if (!Number.isFinite(num)) return { error: `${name} must be a valid number` };
  if (num <= 0 || num > 1) return { error: `${name} must satisfy 0 < value ≤ 1` };
  const nextStrong = name.startsWith('Strong') ? num : strong;
  const nextMod = name.startsWith('Moderate') ? num : moderate;
  if (!(nextStrong > 0 && nextStrong < nextMod && nextMod <= 1)) {
    return { error: 'Require 0 < strong < moderate ≤ 1' };
  }
  return { value: num };
}

export function periodStatusLine(opts: {
  detected: AnalyzeResponse['detectedPeriod'];
  autoNon24: boolean;
  periodOverride: boolean;
  periodHours: number;
  periodMode: string;
  usedPeriod: number;
}): string {
  const { detected, autoNon24, periodOverride, periodHours, periodMode, usedPeriod } = opts;
  if (!detected) {
    if (!autoNon24) return 'Auto off · Using 24.0h';
    return periodOverride ? `Manual ${Number(periodHours).toFixed(1)}h` : 'Using 24.0h default';
  }
  const r = fmtNum(detected.correlation, 3);
  const conf = detected.confidence || '-';
  const det = `${Number(detected.period).toFixed(1)}h (${conf}, r=${r})`;
  if (!autoNon24 || periodMode === 'locked') return `Detected ${det} · Auto off · Using 24.0h`;
  if (periodOverride || periodMode === 'manual') {
    return `Detected ${det} · Manual ${Number(periodHours).toFixed(1)}h`;
  }
  if (periodMode === 'auto-applied') return `Auto-applied ${Number(usedPeriod).toFixed(1)}h (${conf}, r=${r})`;
  return `Detected ${det} · Using ${Number(usedPeriod).toFixed(1)}h default`;
}
