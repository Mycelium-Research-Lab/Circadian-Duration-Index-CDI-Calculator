/**
 * Purpose:         format.test.ts for CDI Calculator V5.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Keep v4 CDI math and glossary labels. No network at runtime.
 * Failure Modes:   Invalid input fails closed or leaves prior state. Parsers do not panic.
 */
import { describe, expect, it } from 'vitest';
import { badgeClass, consolidationShort, fmtHour, fmtNum, fmtThr, formatStamp } from './format';

describe('format helpers', () => {
  it('uses ASCII hyphen for empty numbers', () => {
    expect(fmtNum(null)).toBe('-');
    expect(fmtHour(null)).toBe('-');
  });

  it('formats hour 21 as 21:00', () => {
    expect(fmtHour(21)).toBe('21:00');
  });

  it('maps Strong to b-ok', () => {
    expect(badgeClass('Strong')).toBe('b-ok');
  });

  it('shortens Weak/Absent', () => {
    expect(consolidationShort('Weak/Absent')).toBe('Weak');
  });

  it('keeps two-decimal thresholds', () => {
    expect(fmtThr(0.33)).toBe('0.33');
  });

  it('shows a named time zone without a trailing Z', () => {
    const stamp = formatStamp('2026-12-26T21:46:59.362Z', 'UTC');
    expect(stamp).toContain('UTC');
    expect(stamp).not.toMatch(/Z \(UTC\)/);
    expect(stamp).not.toContain('T21:46:59');
  });
});
