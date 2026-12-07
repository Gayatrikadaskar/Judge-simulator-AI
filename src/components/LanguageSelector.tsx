import { Globe } from 'lucide-react';
import { LANGUAGE_OPTIONS } from '../constants/judges.ts';
import type { Language } from '../types.ts';

interface LanguageSelectorProps {
  value: Language;
  onChange: (lang: Language) => void;
  compact?: boolean;
}

export function LanguageSelector({ value, onChange, compact = false }: LanguageSelectorProps) {
  return (
    <div className="inline-flex items-center gap-2">
      {!compact && (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 whitespace-nowrap">
          <Globe className="h-3.5 w-3.5 text-blue-400" />
          Language
        </span>
      )}
      <div
        role="group"
        aria-label="Simulation language"
        className="inline-flex items-center rounded-lg border border-white/10 bg-[#0B1324] p-1"
      >
        {LANGUAGE_OPTIONS.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
