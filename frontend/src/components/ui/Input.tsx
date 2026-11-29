// React import not required with new JSX transform
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}
export function Input({
  label,
  error,
  className = '',
  id,
  ...props
}: InputProps) {
  const inputId = id || props.name;
  return <div className="w-full">
      {label && <label htmlFor={inputId} className="block text-[13px] font-medium text-slate-700 mb-1">
          {label}
        </label>}
      <input id={inputId} className={`
          flex h-[40px] w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[14px] placeholder:text-slate-400
          focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-[#8B0A2B] disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-slate-50 disabled:text-slate-900 disabled:[-webkit-text-fill-color:#0f172a]
          ${error ? 'border-red-500 focus:ring-red-500' : ''}
          ${className}
        `} {...props} />
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>;
}
