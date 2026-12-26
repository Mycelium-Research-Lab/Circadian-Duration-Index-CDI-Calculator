/**
 * Purpose:         format UI module for CDI Calculator V5.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Operator labels use the V5 glossary. Scoring stays in the Rust engine.
 * Failure Modes:   Missing engine data leaves empty or prior UI state. No network calls.
 */
export function fmtThr(v: number): string {
  if (!Number.isFinite(v)) return '';
  const two = v.toFixed(2);
  return Math.abs(Number(two) - v) < 1e-9 ? two : v.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
}

export function fmtNum(value: unknown, digits = 3): string {
  if (value == null || value === '') return '-';
  const n = Number(value);
  if (!Number.isFinite(n)) return '-';
  return n.toFixed(digits);
}

export function fmtHour(value: unknown): string {
  if (value == null || Number.isNaN(Number(value))) return '-';
  const h = ((Number(value) % 24) + 24) % 24;
  const hour = Math.floor(h);
  const minute = Math.round((h - hour) * 60);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function badgeClass(label?: string | null): string {
  const l = (label || '').toLowerCase();
  if (l.startsWith('strong') || l.includes('consolidated')) return 'b-ok';
  if (l.startsWith('moderate') || l.includes('bimodal') || l.includes('phase')) return 'b-warn';
  if (l.includes('weak') || l.includes('arrhythmic') || l.includes('fragment')) return 'b-bad';
  return 'b-info';
}

export function consolidationShort(c?: string | null): string {
  if (!c) return '-';
  if (c === 'Weak/Absent' || c === 'WeakAbsent') return 'Weak';
  return c;
}

export function sanitizeCsvCell(value: string): string {
  if (/^[=+\-@]/.test(value)) return `'${value}`;
  return value;
}

export function downloadBlob(content: BlobPart, filename: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function formatStamp(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  const tz = timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  if (Number.isNaN(date.getTime())) return `${iso} (${tz})`;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz === 'local' ? undefined : tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value || '';
  return `${pick('year')}-${pick('month')}-${pick('day')} ${pick('hour')}:${pick('minute')}:${pick('second')} ${tz}`;
}

export function sessionStamp(now = new Date()): string {
  return `S-${formatStamp(now.toISOString())}`;
}
