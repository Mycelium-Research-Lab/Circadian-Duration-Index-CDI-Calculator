/**
 * Purpose:         Turn engine failures into operator-readable banners with a reference ID.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      The UI never shows a raw stack trace.
 * Failure Modes:   Unknown throws become a generic banner with a new reference ID.
 */

let seq = 0;

export function errorRefId(now = new Date()): string {
  seq = (seq + 1) % 100;
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const mm = String(now.getUTCMinutes()).padStart(2, '0');
  const ss = String(now.getUTCSeconds()).padStart(2, '0');
  return `CDI-ERR-${y}${m}${d}-${hh}${mm}${ss}-${String(seq).padStart(2, '0')}`;
}

export function operatorError(err: unknown, fallback = 'Scoring failed'): string {
  const raw = err instanceof Error ? err.message : String(err);
  const message = raw.split('\n')[0]?.trim() || fallback;
  return `${message} · Ref ${errorRefId()}`;
}
