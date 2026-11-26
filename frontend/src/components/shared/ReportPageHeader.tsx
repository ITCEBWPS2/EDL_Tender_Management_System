import { FileSpreadsheet, FileText } from 'lucide-react';
import { Button } from '../ui/Button';

export interface ReportPageHeaderProps {
  title: string;
  generatedAt?: string | null;
  userName?: string | null;
  onDownloadPdf: () => void;
  onDownloadExcel: () => void;
  loadingPdf?: boolean;
  loadingExcel?: boolean;
  disableDownload?: boolean;
}

export function ReportPageHeader({
  title,
  generatedAt,
  userName = 'Clerk 2',
  onDownloadPdf,
  onDownloadExcel,
  loadingPdf = false,
  loadingExcel = false,
  disableDownload = false
}: ReportPageHeaderProps) {
  // Format generated date as dd/mm/yyyy, HH:mm
  const formatGeneratedDate = (dateVal?: string | null): string => {
    if (!dateVal) {
      return new Date().toLocaleString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);
    return d.toLocaleString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formattedDate = formatGeneratedDate(generatedAt);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-3">
          <span className="px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-[#FFF1C2] text-[#7A5600] border border-[#FFE08A]">
            Report
          </span>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {title}
          </h1>
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Generated: {formattedDate} | User: {userName || 'Clerk 2'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          onClick={onDownloadPdf}
          isLoading={loadingPdf}
          disabled={disableDownload}
          variant="secondary"
          className="bg-white hover:bg-[#FFF6E5] text-slate-800 shadow-sm border border-slate-200"
          leftIcon={<FileText className="w-4 h-4 text-[#8B0A2B]" />}
        >
          Download PDF
        </Button>

        <Button
          type="button"
          onClick={onDownloadExcel}
          isLoading={loadingExcel}
          disabled={disableDownload}
          variant="primary"
          leftIcon={<FileSpreadsheet className="w-4 h-4 text-white" />}
        >
          Download Excel
        </Button>
      </div>
    </div>
  );
}
