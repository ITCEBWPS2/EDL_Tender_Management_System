// React import not required with new JSX transform
interface SelectOption {
  value: string;
  label: string;
}
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string | React.ReactNode;
  options?: SelectOption[];
  error?: string;
  children?: React.ReactNode;
}
export function Select({
  label,
  options,
  error,
  className = '',
  id,
  children,
  ...props
}: SelectProps) {
  const selectId = id || props.name;
  const safeOptions = Array.isArray(options) ? options : [];
  const hasEmptyOption = safeOptions.some(option => option.value === '');

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className="block text-[13px] font-medium text-slate-700 mb-1">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`
          flex h-[40px] w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[14px] placeholder:text-slate-400
          focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-[#8B0A2B] disabled:cursor-not-allowed disabled:opacity-50
          ${error ? 'border-red-500 focus:ring-red-500' : ''}
          ${className}
        `}
        {...props}
      >
        {children ? (
          children
        ) : (
          <>
            {!hasEmptyOption && (
              <option value="" disabled>
                Select an option
              </option>
            )}
            {safeOptions.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </>
        )}
      </select>
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}
