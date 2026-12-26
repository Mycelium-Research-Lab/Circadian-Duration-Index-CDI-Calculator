/**
 * Purpose:         vite-env.d.ts for CDI Calculator V5.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Keep v4 CDI math and glossary labels. No network at runtime.
 * Failure Modes:   Invalid input fails closed or leaves prior state. Parsers do not panic.
 */
/// <reference types="vite/client" />

declare module '*.png' {
  const src: string;
  export default src;
}
