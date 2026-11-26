// React import not required with new JSX transform
import { BarChart as ReBarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
interface DataPoint {
  name: string;
  value: number;
}
interface BarChartProps {
  data: DataPoint[];
}
export function BarChart({
  data
}: BarChartProps) {
  return <div className="h-full w-full min-h-[220px]">
      <ResponsiveContainer width="100%" height="100%">
        <ReBarChart data={data} margin={{
        top: 5,
        right: 15,
        left: 0,
        bottom: 5
      }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{
          fill: '#64748b',
          fontSize: 11
        }} dy={6} />
          <YAxis axisLine={false} tickLine={false} tick={{
          fill: '#64748b',
          fontSize: 11
        }} />
          <Tooltip cursor={{
          fill: '#f1f5f9'
        }} contentStyle={{
          borderRadius: '8px',
          border: 'none',
          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
          fontSize: '12px'
        }} />
          <Bar dataKey="value" fill="#2563eb" radius={[4, 4, 0, 0]} barSize={30} />
        </ReBarChart>
      </ResponsiveContainer>
    </div>;
}
