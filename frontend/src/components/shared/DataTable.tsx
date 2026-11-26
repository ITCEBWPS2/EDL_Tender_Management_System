import { useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
interface Column<T> {
  header: string;
  accessorKey: keyof T | ((item: T) => React.ReactNode);
  cell?: (item: T) => React.ReactNode;
}
interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  searchKey?: keyof T;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  actions?: React.ReactNode;
  isLoading?: boolean;
  error?: string | null;
  emptyMessage?: string;
}
export function DataTable<T extends {
  id: string;
}>({
  data,
  columns,
  searchKey,
  searchPlaceholder = 'Search...',
  filters,
  actions,
  isLoading,
  error,
  emptyMessage = 'No records found.'
}: DataTableProps<T>) {
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const itemsPerPage = 10;
  // Filter data based on search
  const filteredData = data.filter(item => {
    if (!searchKey) return true;
    const value = item[searchKey];
    if (typeof value === 'string') {
      return value.toLowerCase().includes(searchTerm.toLowerCase());
    }
    return true;
  });
  // Pagination
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedData = filteredData.slice(startIndex, startIndex + itemsPerPage);
  return <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
      {/* Table Header / Controls */}
      <div className="p-3 border-b border-slate-200 flex flex-col sm:flex-row gap-2.5 justify-between items-stretch sm:items-center bg-white">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          {searchKey && <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input type="text" placeholder={searchPlaceholder} className="pl-9 h-[40px] w-full rounded-md border border-slate-300 text-[14px] focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent outline-none" value={searchTerm} onChange={e => {
            setSearchTerm(e.target.value);
            setCurrentPage(1); // Reset to first page on search
          }} />
            </div>}
          {filters && <div className="flex flex-wrap items-center gap-2">{filters}</div>}
        </div>
        {actions && <div className="w-full sm:w-auto flex justify-end">{actions}</div>}
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        <table className="w-full text-[13px] text-left">
          <thead className="text-[11px] text-slate-500 uppercase bg-slate-50 border-b border-slate-200 tracking-wider">
            <tr>
              {columns.map((col, idx) => <th key={idx} className="px-5 py-2.5 font-semibold whitespace-nowrap">
                  <div className="flex items-center gap-2">{col.header}</div>
                </th>)}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={columns.length} className="px-5 py-6 text-center text-slate-500">
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-[#8B0A2B] border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-[13px]">Loading data...</span>
                  </div>
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={columns.length} className="px-5 py-6 text-center text-red-600 bg-red-50/50 font-medium text-[13px]">
                  {error}
                </td>
              </tr>
            ) : paginatedData.length > 0 ? (
              paginatedData.map((item, rowIdx) => <tr key={item.id} className={`
                    border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors h-[42px]
                    ${rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}
                  `}>
                  {columns.map((col, colIdx) => <td key={colIdx} className="px-5 py-2 text-slate-700 text-[13px]">
                      {col.cell ? col.cell(item) : typeof col.accessorKey === 'function' ? col.accessorKey(item) : item[col.accessorKey] as React.ReactNode}
                    </td>)}
                </tr>)
            ) : (
              <tr>
                <td colSpan={columns.length} className="px-5 py-6 text-center text-slate-500 text-[13px]">
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="px-4 py-2 border-t border-slate-200 flex items-center justify-between bg-white text-[13px]">
        <div className="text-[13px] text-slate-500">
          Showing <span className="font-medium">{filteredData.length > 0 ? startIndex + 1 : 0}</span> to{' '}
          <span className="font-medium">
            {Math.min(startIndex + itemsPerPage, filteredData.length)}
          </span>{' '}
          of <span className="font-medium">{filteredData.length}</span> results
        </div>
        <div className="flex gap-1.5">
          <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1 || isLoading || !!error} className="p-1.5 rounded-md border border-slate-300 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages || totalPages === 0 || isLoading || !!error} className="p-1.5 rounded-md border border-slate-300 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>;
}
