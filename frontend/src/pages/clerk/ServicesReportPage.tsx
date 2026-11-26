import React from 'react';
import { ExcelImportReportSheet } from '../../components/shared/ExcelImportReportSheet';
import { SERVICES_REPORT_COLUMNS } from '../../config/servicesReportColumns';

export interface ServicesReportPageProps {
  embedded?: boolean;
}

export function ServicesReportPage({ embedded = false }: ServicesReportPageProps = {}) {
  return (
    <ExcelImportReportSheet
      reportType="services"
      title="Services"
      columns={SERVICES_REPORT_COLUMNS}
    />
  );
}

export default ServicesReportPage;
