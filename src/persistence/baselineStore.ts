import type { BaselineRecord } from '../engine/types';

const KEY = 'cdi.baseline.v1';

export function loadStoredBaseline(): BaselineRecord | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BaselineRecord;
    if (parsed.schemaVersion !== '1') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredBaseline(record: BaselineRecord): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function exportBaselineFile(record: BaselineRecord): void {
  const blob = new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cdi_baseline.json';
  a.click();
  URL.revokeObjectURL(url);
}

export async function importBaselineFile(file: File): Promise<BaselineRecord | null> {
  try {
    const parsed = JSON.parse(await file.text()) as BaselineRecord;
    if (parsed.schemaVersion !== '1') return null;
    return parsed;
  } catch {
    return null;
  }
}
