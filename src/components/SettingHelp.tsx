/**
 * Purpose:         SettingHelp UI module for CDI Calculator V5.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Operator labels use the V5 glossary. Scoring stays in the Rust engine.
 * Failure Modes:   Missing engine data leaves empty or prior UI state. No network calls.
 */
import type { ReactNode } from 'react';
import { IconInfo } from '../icons';

export function SettingInfoButton({
  id,
  label,
  openId,
  onToggle,
}: {
  id: string;
  label: string;
  openId: string | null;
  onToggle: (id: string) => void;
}) {
  const open = openId === id;
  return (
    <button
      type="button"
      className="setting-info-btn"
      data-setting-info=""
      aria-label={`About ${label}`}
      aria-expanded={open}
      aria-controls={`setting-help-${id}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle(id);
      }}
    >
      <IconInfo />
    </button>
  );
}

export function SettingInfoPanel({
  id,
  label,
  openId,
  children,
}: {
  id: string;
  label: string;
  openId: string | null;
  children: ReactNode;
}) {
  if (openId !== id) return null;
  return (
    <div
      id={`setting-help-${id}`}
      className="setting-help"
      data-setting-info=""
      role="region"
      aria-label={`${label} explanation`}
    >
      {children}
    </div>
  );
}
