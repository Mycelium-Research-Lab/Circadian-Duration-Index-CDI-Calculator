/**
 * Purpose:         Lock CDI Results chrome, threshold controls, and setting-help behavior.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Visible labels stay on the V5 glossary. Sample CDI display stays 0.708 in the mocked engine.
 * Failure Modes:   A missing label or control fails the test. Production scoring is not changed here.
 */
import type { Mock } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { analyzeActivity } from './engine';
import './styles/mycelium.css';

const defaultResponse = {
  version: '5.0.0',
  parsed: { activity: [1, 2, 3], detection: { days: 3, resolution: 60 } },
  processed: [1, 2, 3],
  resolution: 60,
  nDays: 3,
  periodHours: 24,
  periodMode: 'default',
  phaseShiftApplied: false,
  phaseShiftAuto: false,
  detectedPeriod: { period: 22, correlation: 0.496, confidence: 'medium' },
  thresholds: { strong: 0.33, moderate: 0.66 },
  cdi: {
    cdi: 0.708,
    consolidation: 'Weak/Absent',
    binsTo95Percent: 17,
    hoursTo95Percent: 17,
    totalActivity: 769.7,
    hourlyData: Array.from({ length: 24 }, (_, h) => ({
      bin: h,
      hour: h,
      activity: h === 21 ? 78 : 20,
      inCDIWindow: h >= 21 || h < 14,
      cumulativePercent: ((h + 1) / 24) * 100,
    })),
    timeRange95Percent: {
      startTimeFormatted: '21:00',
      endTimeFormatted: '14:00',
      duration: 17,
    },
    filter: { applied: true, threshold: 2, filteredTotal: 766.7, target95: 728 },
  },
  ml: {
    features: { features: { cdi: 0.708, acrophaseHours: 3.5, resultantLengthR: 0.3 }, schemaVersion: '1.0' },
    artifacts: { bins: [], flaggedCount: 0, flags: [] },
    longitudinal: { ok: false, notice: 'need 3 days' },
    clustering: { ok: false, notice: 'Need at least 3 days' },
    pattern: { primary: { label: 'Arrhythmic', confidence: 0.6, source: 'unsupervised-rules', rationale: ['test'], disclaimer: 'unsupervised' } },
    exportPayload: { csv: 'cdi\n0.708' },
  },
};

vi.mock('./engine', () => ({
  APP_VERSION: '5.0.0',
  compareBaseline: vi.fn(),
  parseWorkbook: vi.fn(),
  scoreCohort: vi.fn(),
  parseBaseline: vi.fn(),
  loadStoredBaselineRemote: vi.fn().mockResolvedValue(null),
  saveStoredBaselineRemote: vi.fn(),
  clearStoredBaselineRemote: vi.fn(),
  parseActivity: vi.fn(),
  engineMode: () => 'wasm',
  analyzeActivity: vi.fn(),
}));

describe('packaging and pages base', () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

  it('uses a Tauri v2 AppCategory enum variant, not Science', () => {
    const conf = readFileSync(resolve(root, 'src-tauri/tauri.conf.json'), 'utf8');
    expect(conf).toMatch(/"category":\s*"Medical"/);
    expect(conf).not.toMatch(/"category":\s*"Science"/);
  });

  it('resolves Vite asset URLs from VITE_BASE_PATH or ./', () => {
    const vite = readFileSync(resolve(root, 'vite.config.js'), 'utf8');
    expect(vite).toMatch(/base:\s*process\.env\.VITE_BASE_PATH \|\| '\.\/'/);
    const html = readFileSync(resolve(root, 'index.html'), 'utf8');
    expect(html).toMatch(/%BASE_URL%favicon\.ico/);
    expect(html).toMatch(/%BASE_URL%icon\.png/);
  });
});

describe('Mycelium UI interpretation card', () => {
  beforeEach(() => {
    (analyzeActivity as unknown as Mock).mockReset();
    (analyzeActivity as unknown as Mock).mockResolvedValue(defaultResponse);
  });

  it('renders the locked 4-column CDI Interpretation grid', async () => {
    const css = readFileSync(
      resolve(dirname(fileURLToPath(import.meta.url)), 'styles/mycelium.css'),
      'utf8',
    );
    expect(css).toMatch(/\.scale-row\s*\{[^}]*grid-template-columns:\s*92px 56px 62px minmax\(0,\s*1fr\)/s);
    expect(css).toMatch(/--bar-out:\s*#cbd5e1/);
    expect(css).toMatch(/--bar-in:\s*#0284c7/);

    render(<App />);
    const card = await screen.findByTestId('cdi-interpretation');
    const rows = card.querySelectorAll('.scale-row');
    expect(rows).toHaveLength(3);
    rows.forEach((row) => {
      expect(row.children).toHaveLength(4);
      expect(row.querySelector('.badge')).toBeTruthy();
      expect(row.querySelector('.op')).toBeTruthy();
      expect(row.querySelector('.thr')).toBeTruthy();
      expect(row.querySelector('.desc')).toBeTruthy();
    });
    expect(screen.getByLabelText('Strong threshold')).toBeTruthy();
    expect(screen.getByLabelText('Moderate threshold')).toBeTruthy();
    expect(screen.getByLabelText('Weak threshold (derived)')).toBeTruthy();
    expect(card.textContent).toMatch(/Strong consolidation/);
    expect(card.textContent).toMatch(/Weak\/absent consolidation/);
  });

  it('explains that manual paste separators split counts, and days come from the count total', async () => {
    render(<App />);
    await screen.findByText(/RESEARCH WORKBENCH/);
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: 'Manual Input' }));
    });
    const help = screen.getByText(/Commas, spaces, tabs, and line breaks separate one count from the next/);
    expect(help.textContent).toMatch(/detects 1 to 14 days from the total number of counts/);
    expect(screen.getByLabelText('Activity data').getAttribute('aria-describedby')).toBe('manual-paste-help');
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: 'CSV Upload' }));
    });
    expect(screen.queryByText(/Commas, spaces, tabs, and line breaks separate one count from the next/)).toBeNull();
  });

  it('shows GovCon chrome, attribution, and theme toggle', async () => {
    render(<App />);
    expect(await screen.findByText(/RESEARCH WORKBENCH/)).toBeTruthy();
    expect(screen.getAllByText(/Tool created by Joey Taylor/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText('Daylight Technical')).toBeTruthy();
    expect(screen.getByLabelText('Command Dark')).toBeTruthy();
    expect(screen.getAllByText(/v5\.0\.0/).length).toBeGreaterThanOrEqual(1);
    const mark = document.querySelector('.brand-mark img');
    expect(mark).toBeTruthy();
    expect(mark.getAttribute('width')).toBe('40');
    expect(mark.getAttribute('height')).toBe('40');
  });

  it('keeps auto non-24h period on by default and shows Detected Period status', async () => {
    render(<App />);
    expect(await screen.findByText(/Detected Period/)).toBeTruthy();
    const autoToggle = screen.getByLabelText('Auto non-24h circadian period');
    expect(autoToggle).toBeTruthy();
    expect(autoToggle.checked).toBe(true);
    expect(screen.queryByText(/Custom circadian period/)).toBeNull();
    expect(screen.getByText(/Detected 22.0h \(medium, r=0.496\) · Using 24.0h default/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Manual override' })).toBeTruthy();
    expect(screen.getByLabelText('Enable phase shift per day').checked).toBe(false);
    expect(screen.queryByText(/Auto-enabled for high-confidence non-24h period/)).toBeNull();

    await act(async () => {
      fireEvent.click(autoToggle);
    });
    expect(autoToggle.checked).toBe(false);
    expect(screen.getByText(/Auto off · Using 24.0h/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Manual override' })).toBeNull();
  });

  it('opens a pressable info panel for each setting without toggling the checkbox', async () => {
    const css = readFileSync(
      resolve(dirname(fileURLToPath(import.meta.url)), 'styles/mycelium.css'),
      'utf8',
    );
    expect(css).toMatch(/\.setting-info-btn[\s\S]*?color:\s*var\(--accent\)/);
    expect(css).toMatch(/\.setting-help[\s\S]*?background:\s*var\(--accent-well\)/);
    expect(css).toMatch(/\.setting-help[\s\S]*?border-left:\s*3px solid var\(--accent\)/);

    render(<App />);
    const phaseBox = await screen.findByLabelText('Enable phase shift per day');
    const autoBox = screen.getByLabelText('Auto non-24h circadian period');
    const phaseInfo = screen.getByRole('button', { name: 'About Enable phase shift per day' });
    const autoInfo = screen.getByRole('button', { name: 'About Auto non-24h circadian period' });

    expect(phaseBox.closest('label').contains(phaseInfo)).toBe(false);
    expect(autoBox.closest('label').contains(autoInfo)).toBe(false);
    expect(phaseBox.checked).toBe(false);
    expect(autoBox.checked).toBe(true);

    await act(async () => {
      fireEvent.click(phaseInfo);
    });
    expect(phaseBox.checked).toBe(false);
    expect(screen.getByRole('region', { name: 'Enable phase shift per day explanation' }).textContent).toMatch(
      /free-running animals/i,
    );
    expect(screen.getByRole('region', { name: 'Enable phase shift per day explanation' }).textContent).toMatch(
      /auto-enables when high-confidence/i,
    );
    expect(screen.queryByRole('region', { name: 'Auto non-24h circadian period explanation' })).toBeNull();

    await act(async () => {
      fireEvent.click(autoInfo);
    });
    expect(autoBox.checked).toBe(true);
    expect(screen.queryByRole('region', { name: 'Enable phase shift per day explanation' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Auto non-24h circadian period explanation' }).textContent).toMatch(
      /r ≥ 0\.70/,
    );
    expect(screen.getByRole('region', { name: 'Auto non-24h circadian period explanation' }).textContent).toMatch(
      /locked to 24\.0 h/,
    );

    await act(async () => {
      fireEvent.click(autoInfo);
    });
    expect(screen.queryByRole('region', { name: 'Auto non-24h circadian period explanation' })).toBeNull();

    await act(async () => {
      fireEvent.click(phaseInfo);
    });
    expect(screen.getByRole('region', { name: 'Enable phase shift per day explanation' })).toBeTruthy();
    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    expect(screen.queryByRole('region', { name: 'Enable phase shift per day explanation' })).toBeNull();

    await act(async () => {
      fireEvent.click(autoInfo);
    });
    await act(async () => {
      fireEvent.mouseDown(document.body);
    });
    expect(screen.queryByRole('region', { name: 'Auto non-24h circadian period explanation' })).toBeNull();
  });

  it('auto-enables phase shift for a high-confidence non-24h period', async () => {
    (analyzeActivity as unknown as Mock).mockResolvedValue({
      ...defaultResponse,
      periodHours: 25,
      periodMode: 'auto-applied',
      phaseShiftApplied: true,
      phaseShiftAuto: true,
      detectedPeriod: { period: 25, correlation: 0.84, confidence: 'high' },
    });
    render(<App />);
    expect(await screen.findByText(/Auto-applied 25.0h \(high, r=0.840\)/)).toBeTruthy();
    expect(screen.getByLabelText('Enable phase shift per day').checked).toBe(true);
    expect(screen.getByText(/Auto-enabled for high-confidence non-24h period/)).toBeTruthy();
  });
});
