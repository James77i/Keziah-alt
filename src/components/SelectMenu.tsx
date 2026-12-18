import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectMenuProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  variant?: 'pill' | 'field';
  disabled?: boolean;
  className?: string;
}

export function SelectMenu({
  id,
  ariaLabel,
  value,
  options,
  onChange,
  placeholder = 'Select an option',
  variant = 'field',
  disabled = false,
  className = ''
}: SelectMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const generatedId = useId();
  const buttonId = id || generatedId;

  const selectedOption = options.find((opt) => opt.value === value) || options[0];

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const triggerClasses =
    variant === 'pill'
      ? 'inline-flex items-center justify-between gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.13] text-[#111111] dark:text-white transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#b98b4d]/40 dark:focus:ring-[#dfb777]/40'
      : 'w-full inline-flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-sm bg-black/[0.04] hover:bg-black/[0.07] dark:bg-white/[0.07] dark:hover:bg-white/[0.11] text-[#111111] dark:text-white transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#b98b4d]/40 dark:focus:ring-[#dfb777]/40';

  return (
    <div ref={containerRef} className={`relative ${variant === 'field' ? 'w-full' : 'inline-block'} ${className}`}>
      <button
        id={buttonId}
        type="button"
        disabled={disabled || options.length === 0}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`${triggerClasses} disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-[#6f6a62] dark:text-white/65 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#8a642f] dark:text-[#dfb777]' : ''
          }`}
        />
      </button>

      {open && options.length > 0 && (
        <ul
          role="listbox"
          aria-labelledby={buttonId}
          className={`absolute left-0 mt-1.5 z-50 rounded-xl bg-white dark:bg-[#1a1a1a] shadow-[0_14px_38px_rgba(0,0,0,0.16)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.85)] p-1.5 max-h-60 overflow-y-auto space-y-0.5 ${
            variant === 'pill' ? 'min-w-[180px]' : 'w-full min-w-[180px]'
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#b98b4d]/15 text-[#8a642f] dark:bg-[#dfb777]/18 dark:text-[#dfb777] font-semibold'
                      : 'text-[#111111] dark:text-white/90 hover:bg-[#F2F3F5] dark:hover:bg-white/[0.08]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
