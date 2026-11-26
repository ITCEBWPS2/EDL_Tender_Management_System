import React from 'react';
import { ExcelImportReportSheet } from '../../components/shared/ExcelImportReportSheet';
import { MATERIALS_REPORT_COLUMNS } from '../../config/materialsReportColumns';

export interface MaterialsReportPageProps {
  embedded?: boolean;
}

export function MaterialsReportPage({ embedded = false }: MaterialsReportPageProps = {}) {
  return (
    <ExcelImportReportSheet
      reportType="materials"
      title="Materials"
      columns={MATERIALS_REPORT_COLUMNS}
    />
  );
}

export default MaterialsReportPage;
