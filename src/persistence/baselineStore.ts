/**
 * Purpose:         Store, export, and import the one active baseline record.
 * Requirement IDs: REQ-BASELINE
 * Invariants:      Only schemaVersion "1" is accepted. Scoring still runs if storage fails.
 * Failure Modes:   Corrupt or unknown-schema JSON is rejected. Comparison stays off.
 */

import { clearStoredBaselineRemote, loadStoredBaselineRemote, parseBaseline, saveStoredBaselineRemote } from '../engine';
import type { BaselineRecord } from '../engine/types';

const KEY = 'cdi.baseline.v1';

function accept(record: BaselineRecord | null): BaselineRecord | null {
  if (!record || record.schemaVersion !== '1') return null;
  return record;
}

export function loadStoredBaseline(): BaselineRecord | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return accept(JSON.parse(raw) as BaselineRecord);
  } catch {
    return null;
  }
}

export async function loadStoredBaselineAsync(): Promise<BaselineRecord | null> {
  try {
    const remote = await loadStoredBaselineRemote();
    if (remote) return accept(remote);
  } catch {
    // Pages and a missing Tauri app-data file fall back to local storage.
  }
  return loadStoredBaseline();
}

export function saveStoredBaseline(record: BaselineRecord): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(record));
    void saveStoredBaselineRemote(record);
    return true;
  } catch {
    return false;
  }
}

export function clearStoredBaseline(): void {
  localStorage.removeItem(KEY);
  void clearStoredBaselineRemote();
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
    return accept(await parseBaseline(await file.text()));
  } catch {
    return null;
  }
}
