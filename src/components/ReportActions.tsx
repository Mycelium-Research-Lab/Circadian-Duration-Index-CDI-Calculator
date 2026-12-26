/**
 * Purpose:         Render Print, Export report, and Export PDF actions.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Export uses the current scored response. Labels stay unchanged.
 * Failure Modes:   A missing response leaves export as a no-op. PDF errors surface in the banner.
 */
import { IconDownload, IconPrint } from '../icons';

export function ReportActions({
  onPrint,
  onExportReport,
  onExportPdf,
}: {
  onPrint: () => void;
  onExportReport: () => void;
  onExportPdf?: () => void;
}) {
  return (
    <div className="env-actions">
      <button className="btn btn-sm" type="button" onClick={onPrint}>
        <IconPrint /> Print
      </button>
      <button className="btn btn-sm btn-cyan-outline" type="button" onClick={onExportReport}>
        <IconDownload /> Export report
      </button>
      {onExportPdf && (
        <button className="btn btn-sm" type="button" onClick={onExportPdf}>
          <IconDownload /> Export PDF
        </button>
      )}
    </div>
  );
}
