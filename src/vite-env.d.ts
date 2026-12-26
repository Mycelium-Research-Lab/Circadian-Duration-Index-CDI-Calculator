/**
 * Purpose:         Declare Vite client types for the frontend build.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      The reference stays on vite/client.
 * Failure Modes:   Missing types fail typecheck. Runtime scoring is unaffected.
 */
/// <reference types="vite/client" />

declare module '*.png' {
  const src: string;
  export default src;
}
