/**
 * Purpose:         Render pressable setting explanations without toggling the checkbox.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Only one help panel is open. Escape and outside click close it.
 * Failure Modes:   An unknown help id leaves every panel closed.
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
