// React import not required with new JSX transform
interface AgingData {
  range: string;
  count: number;
  color: string;
}
interface AgingTableProps {
  data: AgingData[];
}
export function AgingTable({
  data
}: AgingTableProps) {
  return <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full text-[13px] text-left min-w-[360px]">
        <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] tracking-wider">
          <tr>
            <th className="px-5 py-2.5 font-semibold">Age Range</th>
            <th className="px-5 py-2.5 font-semibold text-right">Count</th>
            <th className="px-5 py-2.5 font-semibold">Status Level</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {data.map(item => <tr key={item.range} className="hover:bg-slate-50 h-[40px]">
              <td className="px-5 py-2 font-medium text-slate-900 text-[13px]">
                {item.range} Days
              </td>
              <td className="px-5 py-2 text-right text-slate-600 text-[13px]">
                {item.count}
              </td>
              <td className="px-5 py-2">
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${item.color}`}>
                  {item.count > 0 ? 'Active' : 'Clear'}
                </span>
              </td>
            </tr>)}
        </tbody>
      </table>
    </div>;
}
