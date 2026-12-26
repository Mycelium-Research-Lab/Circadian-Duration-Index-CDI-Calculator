/**
 * Purpose:         Declare TypeScript types for analyze, ML, cohort, and baseline payloads.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Field names stay camelCase to match the Rust serde output.
 * Bounded Context: ML
 * Failure Modes:   Missing optional fields stay undefined. The UI renders empty states.
 */
export interface HourlyBin {
  bin: number;
  hour: number;
  activity: number;
  inCDIWindow: boolean;
  cumulativePercent: number;
}

export interface TimeRange95 {
  duration: number;
  endTime: number;
  endTimeFormatted: string;
  startTime: number;
  startTimeFormatted: string;
}

export interface CdiResult {
  binsTo95Percent: number;
  cdi: number;
  consistentStartBin: number;
  consolidation: string;
  consolidationLevel: number;
  filter: { applied: boolean; filteredTotal: number; target95: number; threshold: number };
  hourlyData: HourlyBin[];
  hoursTo95Percent: number;
  onsetBin: number;
  onsetHour: number;
  periodHours: number;
  thresholds: { moderate: number; strong: number };
  timeRange95Percent: TimeRange95;
  totalActivity: number;
}

export interface DetectedPeriod {
  period: number;
  correlation: number;
  confidence: string;
}

export interface AnalyzeRequest {
  csvText?: string;
  manualText?: string;
  activity?: number[];
  inputKind?: string;
  resolutionMinutes?: number;
  nDays?: number;
  periodHours?: number;
  strongThreshold?: number;
  moderateThreshold?: number;
  enablePeriodLengthening?: boolean;
  autoCalculateShift?: boolean;
  autoNon24Period?: boolean;
  enableCustomPeriod?: boolean;
  hourShiftPerDay?: number;
  artifactDetectionEnabled?: boolean;
  excludedBins?: number[];
  supervisedModel?: unknown;
  seed?: number;
  loadSample?: boolean;
}

export interface PatternLabel {
  label?: string;
  confidence?: number;
  source?: string;
  rationale?: string[];
  disclaimer?: string;
}

export interface ArtifactBin {
  bin: number;
  flagged?: boolean;
  timestampHours?: number;
  kind?: string;
  activity?: number;
  madScore?: number;
  isolationScore?: number;
}

export interface AnalyzeResponse {
  version: string;
  parsed: { activity: number[]; detection?: { days: number; resolution: number } | null };
  processed: number[];
  resolution: number;
  nDays: number;
  periodHours: number;
  detectedPeriod?: DetectedPeriod | null;
  periodMode: string;
  phaseShiftApplied: boolean;
  phaseShiftAuto: boolean;
  cdi?: CdiResult | null;
  thresholds: { strong: number; moderate: number };
  ml: {
    features?: { features?: Record<string, number | null>; schemaVersion?: string };
    pattern?: { primary?: PatternLabel; unsupervised?: PatternLabel };
    longitudinal?: {
      ok?: boolean;
      notice?: string;
      trend?: string;
      slope?: number;
      interpretation?: string;
      daily?: Array<{ dayNumber: number; cdi: number }>;
    };
    clustering?: {
      ok?: boolean;
      notice?: string;
      sampleSize?: number;
      suggested?: { strong: number; moderate: number };
      clusters?: Array<{ name: string; count: number; meanCdi: number }>;
    };
    artifacts?: { bins?: ArtifactBin[]; flaggedCount?: number; flags?: boolean[] };
    excludedBins?: number[];
    rawCdi?: { cdi?: number };
    cleanedCdi?: { cdi?: number };
    cdiDelta?: number;
    exportPayload?: { csv: string };
  };
}

export interface BaselineRecord {
  schemaVersion: string;
  appVersion: string;
  savedAt: string;
  timeZone: string;
  settings: {
    strongThreshold: number;
    moderateThreshold: number;
    periodHours: number | null;
    autoNon24Period: boolean;
    enablePeriodLengthening: boolean;
    artifactsOn: boolean;
  };
  result: {
    cdi: number;
    periodHours: number;
    consolidation: string;
  };
  ml: {
    patternPrimary: string | null;
    features: Record<string, number | null> | null;
  };
}

export interface BaselineCompare {
  deltaCdi: number;
  deltaPeriodHours: number;
  drift: boolean;
  settingsMismatch: boolean;
}

export interface CohortRow {
  subjectId: string;
  cdi: number;
  periodHours: number;
  consolidation: string;
  baselineCdi?: number | null;
  deltaCdi?: number | null;
  drift?: boolean;
}

export interface CohortResult {
  rows: CohortRow[];
  skipped: Array<{ subjectId: string; reason: string }>;
  subjects: Array<{ subjectId: string; response: AnalyzeResponse }>;
}
