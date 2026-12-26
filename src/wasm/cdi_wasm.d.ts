/* tslint:disable */
/* eslint-disable */
export function version(): string;
export function analyze_activity_json(json: string): string;
export function detect_artifacts_json(json: string): string;
export function suggest_thresholds_json(json: string): string;
export function evaluate_supervised_model_json(model_json: string, features_json: string): string;
export function export_report_json(analysis_json: string): string;
export function parse_activity_json(text: string, kind: string): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
  readonly memory: WebAssembly.Memory;
  readonly analyze_activity_json: (a: number, b: number, c: number) => void;
  readonly detect_artifacts_json: (a: number, b: number, c: number) => void;
  readonly evaluate_supervised_model_json: (a: number, b: number, c: number, d: number, e: number) => void;
  readonly export_report_json: (a: number, b: number, c: number) => void;
  readonly parse_activity_json: (a: number, b: number, c: number, d: number, e: number) => void;
  readonly suggest_thresholds_json: (a: number, b: number, c: number) => void;
  readonly version: (a: number) => void;
  readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
  readonly __wbindgen_export_0: (a: number, b: number, c: number) => void;
  readonly __wbindgen_export_1: (a: number, b: number) => number;
  readonly __wbindgen_export_2: (a: number, b: number, c: number, d: number) => number;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;
/**
* Instantiates the given `module`, which can either be bytes or
* a precompiled `WebAssembly.Module`.
*
* @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
*
* @returns {InitOutput}
*/
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
* If `module_or_path` is {RequestInfo} or {URL}, makes a request and
* for everything else, calls `WebAssembly.instantiate` directly.
*
* @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
*
* @returns {Promise<InitOutput>}
*/
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
