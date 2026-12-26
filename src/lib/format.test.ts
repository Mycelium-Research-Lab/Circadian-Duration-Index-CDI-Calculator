import { describe, expect, it } from 'vitest';
import { badgeClass, consolidationShort, fmtHour, fmtNum, fmtThr } from './format';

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
});
