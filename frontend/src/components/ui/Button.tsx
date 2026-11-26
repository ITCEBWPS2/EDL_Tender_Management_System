// React import not required with new JSX transform
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost' | 'success';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  className = '',
  disabled,
  style,
  ...props
}: ButtonProps) {
  const baseStyles =
    'inline-flex items-center justify-center rounded-[10px] font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#F5B700] disabled:opacity-50 disabled:pointer-events-none active:translate-y-0 cursor-pointer';

  const variants = {
    primary:
      'bg-gradient-to-r from-[#8B0A2B] to-[#A50D32] text-white shadow-md shadow-[#8B0A2B]/25 hover:from-[#A50D32] hover:to-[#B8143C] hover:-translate-y-0.5 active:translate-y-0',
    secondary:
      'bg-white border border-[#8B0A2B] text-[#8B0A2B] hover:bg-[#FFF6E5] active:bg-[#FFE08A]/30',
    outline:
      'bg-white border border-[#8B0A2B] text-[#8B0A2B] hover:bg-[#FFF6E5] active:bg-[#FFE08A]/30',
    ghost:
      'bg-transparent text-[#8B0A2B] hover:bg-[#8B0A2B]/[0.08] active:bg-[#8B0A2B]/[0.15]',
    danger:
      'bg-red-600 text-white hover:bg-red-700 shadow-sm focus:ring-red-500',
    success:
      'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm focus:ring-emerald-500',
  };

  const sizes = {
    sm: 'h-[32px] px-2.5 text-xs',
    md: 'h-[38px] px-3.5 py-1.5 text-[13px]',
    lg: 'h-[42px] px-5 py-2 text-[15px]',
  };

  return (
    <button
      className={`${baseStyles} ${variants[variant] || variants.primary} ${sizes[size]} ${className}`}
      disabled={disabled || isLoading}
      style={style}
      {...props}
    >
      {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin text-current" />}
      {!isLoading && leftIcon && <span className="mr-2">{leftIcon}</span>}
      {children}
    </button>
  );
}
