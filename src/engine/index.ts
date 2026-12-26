/**
 * Purpose:         Load Tauri IPC or WASM and expose typed engine commands to the UI.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Browser scoring uses WASM. Desktop scoring uses Tauri. Labels stay unchanged.
 * Failure Modes:   A missing host or parse error throws to the session banner.
 */
/**
 * Engine adapter: Tauri IPC inside the desktop .exe, WASM in a standard browser.
 */

import type { AnalyzeRequest, AnalyzeResponse, BaselineCompare, BaselineRecord, CohortResult } from './types';

function isTauri(): boolean {
  return typeof window !== 'undefined' && Boolean((window as Window & { __TAURI_INTERNALS__?: unknown; __TAURI__?: unknown }).__TAURI_INTERNALS__ || (window as Window & { __TAURI__?: unknown }).__TAURI__);
}

type WasmApi = {
  default: () => Promise<void>;
  analyze_activity_json: (json: string) => string;
  detect_artifacts_json: (json: string) => string;
  suggest_thresholds_json: (json: string) => string;
  evaluate_supervised_model_json: (modelJson: string, featuresJson: string) => string;
  export_report_json: (json: string) => string;
  parse_activity_json: (text: string, kind: string) => string;
  parse_workbook_json?: (json: string) => string;
  parse_baseline_json_cmd?: (json: string) => string;
  score_cohort_json?: (json: string) => string;
  compare_baseline_json?: (json: string) => string;
  render_pdf_json?: (json: string) => string;
};

let wasmApi: WasmApi | null = null;

async function getWasm(): Promise<WasmApi> {
  if (wasmApi) return wasmApi;
  const mod = (await import('../wasm/cdi_wasm.js')) as unknown as WasmApi;
  await mod.default();
  wasmApi = mod;
  return wasmApi;
}

async function viaJson<T>(fnName: keyof WasmApi, payload: unknown): Promise<T> {
  const wasm = await getWasm();
  const fn = wasm[fnName];
  if (typeof fn !== 'function') {
    throw new Error(`WASM engine is missing ${String(fnName)}`);
  }
  return JSON.parse((fn as (json: string) => string)(typeof payload === 'string' ? payload : JSON.stringify(payload))) as T;
}

export async function analyzeActivity(request: AnalyzeRequest): Promise<AnalyzeResponse> {
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke('analyze_activity', { request });
  }
  return viaJson('analyze_activity_json', request);
}

export async function detectArtifacts(request: AnalyzeRequest): Promise<unknown> {
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke('detect_artifacts', { request });
  }
  return viaJson('detect_artifacts_json', request);
}

export async function suggestThresholds(request: AnalyzeRequest): Promise<unknown> {
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke('suggest_thresholds', { request });
  }
  return viaJson('suggest_thresholds_json', request);
}

export async function evaluateSupervisedModel(model: unknown, features: unknown): Promise<unknown> {
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke('evaluate_supervised_model', { model, features });
  }
  const wasm = await getWasm();
  return JSON.parse(wasm.evaluate_supervised_model_json(JSON.stringify(model), JSON.stringify(features)));
}

export async function exportReport(response: AnalyzeResponse): Promise<unknown> {
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke('export_report', { response });
  }
  return viaJson('export_report_json', response);
}

export async function parseActivity(text: string, kind: string): Promise<unknown> {
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke('parse_activity', { text, kind });
  }
  const wasm = await getWasm();
  return JSON.parse(wasm.parse_activity_json(text, kind));
}

export async function parseWorkbook(bytes: number[], hint?: string, fileStem?: string, cohortMode = false): Promise<unknown> {
  const payload = { bytes, hint, fileStem, cohortMode };
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke('parse_workbook', { bytes, hint, fileStem, cohortMode });
  }
  return viaJson('parse_workbook_json', payload);
}

export async function parseBaseline(text: string): Promise<BaselineRecord> {
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke('parse_baseline', { text });
  }
  return viaJson('parse_baseline_json_cmd', text);
}

export async function loadStoredBaselineRemote(): Promise<BaselineRecord | null> {
  if (!isTauri()) return null;
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke('load_stored_baseline');
}

export async function saveStoredBaselineRemote(record: BaselineRecord): Promise<void> {
  if (!isTauri()) return;
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('save_stored_baseline', { record });
}

export async function clearStoredBaselineRemote(): Promise<void> {
  if (!isTauri()) return;
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('clear_stored_baseline');
}

export async function compareBaseline(current: AnalyzeResponse, baseline: BaselineRecord, settings: BaselineRecord['settings']): Promise<BaselineCompare> {
  const payload = { current, baseline, settings };
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke('compare_baseline', payload);
  }
  return viaJson('compare_baseline_json', payload);
}

export async function scoreCohort(payload: unknown): Promise<CohortResult> {
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke('score_cohort', { request: payload });
  }
  return viaJson('score_cohort_json', payload);
}

export async function renderPdf(payload: unknown): Promise<number[]> {
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke('render_pdf', { request: payload });
  }
  return viaJson('render_pdf_json', payload);
}

export function engineMode(): 'tauri' | 'wasm' {
  return isTauri() ? 'tauri' : 'wasm';
}

export const APP_VERSION = '5.0.0';
