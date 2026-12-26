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
