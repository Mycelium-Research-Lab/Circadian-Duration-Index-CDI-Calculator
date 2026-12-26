/**
 * Purpose:         Download JSON, PDF, and feature exports from the current response.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Export filenames stay local. No network upload occurs.
 * Failure Modes:   A missing response is a no-op. PDF failures throw to the session banner.
 */
import { APP_VERSION, renderPdf } from '../engine';
import type { AnalyzeResponse, BaselineCompare, BaselineRecord, CohortResult } from '../engine/types';
import { downloadBlob, sanitizeCsvCell } from './format';

export function exportJsonReport(response: AnalyzeResponse): void {
  const ml = response.ml;
  const payload = {
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
    cdi: response.cdi,
    resolution: response.resolution,
    nDays: response.nDays,
    periodHours: response.periodHours,
    detectedPeriod: response.detectedPeriod,
    thresholds: response.thresholds,
    ml: {
      features: ml?.features?.features,
      pattern: ml?.pattern,
      longitudinal: ml?.longitudinal,
      clustering: ml?.clustering,
      artifacts: { flaggedCount: ml?.artifacts?.flaggedCount, excludedBins: ml?.excludedBins },
    },
  };
  downloadBlob(JSON.stringify(payload, null, 2), 'cdi_report.json', 'application/json');
}

export function exportFeatures(response: AnalyzeResponse, format: 'csv' | 'json'): void {
  const payload = response.ml?.exportPayload;
  if (!payload) return;
  if (format === 'csv') {
    const safe = payload.csv
      .split('\n')
      .map((line) => line.split(',').map((cell) => sanitizeCsvCell(cell)).join(','))
      .join('\n');
    downloadBlob(safe, 'cdi_features.csv', 'text/csv');
  } else {
    downloadBlob(JSON.stringify(payload, null, 2), 'cdi_features.json', 'application/json');
  }
}

export async function exportPdfReport(opts: {
  response: AnalyzeResponse | null;
  cohort: CohortResult | null;
  baseline: BaselineRecord | null;
  comparison: BaselineCompare | null;
}): Promise<void> {
  const bytes = await renderPdf({
    subjectId: opts.cohort ? undefined : 'sample',
    response: opts.response,
    cohort: opts.cohort,
    baseline: opts.baseline,
    comparison: opts.comparison,
  });
  downloadBlob(new Uint8Array(bytes), 'cdi_lab_report.pdf', 'application/pdf');
}
