/**
 * Purpose:         Render the command bar, result tabs, version chip, and theme switch.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Theme names stay Daylight Technical and Command Dark. Version is the app version.
 * Failure Modes:   Unknown theme values still render both theme buttons. Tab changes stay local.
 */

import { APP_VERSION } from '../engine';
import { IconBars, IconMoon, IconNet, IconSun } from '../icons';
import cdiMark from '../assets/cdi-mark.png';

export function CommandBar({
  tab,
  theme,
  onTab,
  onTheme,
}: {
  tab: string;
  theme: string;
  onTab: (tab: string) => void;
  onTheme: (theme: string) => void;
}) {
  return (
    <header className="command-bar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <img src={cdiMark} alt="" width="40" height="40" />
        </div>
        <div className="brand-text">
          <span className="brand-kicker">Mycelium Research Lab · Chronobiology</span>
          <span className="brand-title">Circadian Duration Index (CDI) Calculator</span>
          <span className="brand-credit">Tool created by Joey Taylor | Methodology by Dr. Melissa E. Richardson PhD</span>
        </div>
      </div>
      <nav className="nav-tabs" role="tablist" aria-label="Results views">
        <button className="nav-tab" type="button" role="tab" aria-selected={tab === 'results'} onClick={() => onTab('results')}>
          <IconBars /> CDI Results
        </button>
        <button className="nav-tab" type="button" role="tab" aria-selected={tab === 'ml'} onClick={() => onTab('ml')}>
          <IconNet /> ML &amp; Pattern Analysis
        </button>
        <button className="nav-tab" type="button" role="tab" aria-selected={tab === 'cohort'} onClick={() => onTab('cohort')}>
          Cohort
        </button>
      </nav>
      <div className="tools">
        <span className="status-chip" title="Runs fully offline">
          <span className="mono">v{APP_VERSION}</span>
          <span className="sep">·</span>
          <span className="dot" aria-hidden="true" />
          <span>OFFLINE-READY</span>
        </span>
        <div className="theme-switch" role="group" aria-label="Theme">
          <button className="theme-opt" type="button" aria-pressed={theme === 'daylight'} aria-label="Daylight Technical" title="Daylight Technical" onClick={() => onTheme('daylight')}>
            <IconSun />
          </button>
          <button className="theme-opt" type="button" aria-pressed={theme === 'command-dark'} aria-label="Command Dark" title="Command Dark" onClick={() => onTheme('command-dark')}>
            <IconMoon />
          </button>
        </div>
      </div>
    </header>
  );
}
