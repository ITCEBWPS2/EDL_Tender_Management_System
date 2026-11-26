import React from 'react';
import { ExcelImportReportSheet } from '../../components/shared/ExcelImportReportSheet';
import { POLES_REPORT_COLUMNS } from '../../config/polesReportColumns';

export interface PolesReportPageProps {
  embedded?: boolean;
}

export function PolesReportPage({ embedded = false }: PolesReportPageProps = {}) {
  return (
    <ExcelImportReportSheet
      reportType="poles"
      title="Poles"
      columns={POLES_REPORT_COLUMNS}
    />
  );
}

export default PolesReportPage;
