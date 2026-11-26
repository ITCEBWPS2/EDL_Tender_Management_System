import { useSearchParams } from 'react-router-dom';
import { Layers, FileSpreadsheet } from 'lucide-react';
import { PolesReportPage } from './PolesReportPage';
import { MaterialsReportPage } from './MaterialsReportPage';
import { ServicesReportPage } from './ServicesReportPage';
import { ErrorBoundary } from '../../components/shared/ErrorBoundary';
import { PillTabs } from '../../components/ui/PillTabs';

export type ReportTab = 'poles' | 'materials' | 'services';

export function Clerk2ReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Active tab from URL search param ?tab=poles|materials|services, defaulting to 'poles'
  const tabParam = (searchParams.get('tab') || '').toLowerCase();
  const activeTab: ReportTab =
    tabParam === 'materials' ? 'materials' : tabParam === 'services' ? 'services' : 'poles';

  const handleTabChange = (tab: ReportTab) => {
    setSearchParams({ tab });
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Page Title Header */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-[#FFF1C2] text-[#7A5600] border border-[#FFE08A]">
              Reports Hub
            </span>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Reports</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Poles, Materials and Services reports with real-time filtering, preview and export
          </p>
        </div>

        {/* Tab Indicator Pill */}
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200/80">
          <FileSpreadsheet className="w-4 h-4 text-[#8B0A2B]" />
          <span>
            Active:{' '}
            <span className="text-[#8B0A2B] font-bold capitalize">
              {activeTab} Report
            </span>
          </span>
        </div>
      </div>

      {/* Main Tab Navigation Buttons */}
      <PillTabs
        tabs={[
          { key: 'poles', label: 'Poles', icon: <Layers className="w-4 h-4" /> },
          { key: 'materials', label: 'Materials', icon: <Layers className="w-4 h-4" /> },
          { key: 'services', label: 'Services', icon: <Layers className="w-4 h-4" /> }
        ]}
        activeKey={activeTab}
        onChange={(key) => handleTabChange(key as ReportTab)}
      />

      {/* Tab Panels: keep mounted so user filters and preview states remain preserved */}
      <ErrorBoundary fallbackTitle="Poles Report Error" fallbackMessage="Could not load Poles Report. Please try again or refresh the page.">
        <div className={activeTab === 'poles' ? 'block' : 'hidden'}>
          <PolesReportPage />
        </div>
      </ErrorBoundary>

      <ErrorBoundary fallbackTitle="Materials Report Error" fallbackMessage="Could not load Materials Report. Please try again or refresh the page.">
        <div className={activeTab === 'materials' ? 'block' : 'hidden'}>
          <MaterialsReportPage />
        </div>
      </ErrorBoundary>

      <ErrorBoundary fallbackTitle="Services Report Error" fallbackMessage="Could not load Services Report. Please try again or refresh the page.">
        <div className={activeTab === 'services' ? 'block' : 'hidden'}>
          <ServicesReportPage />
        </div>
      </ErrorBoundary>
    </div>
  );
}

export default Clerk2ReportsPage;
