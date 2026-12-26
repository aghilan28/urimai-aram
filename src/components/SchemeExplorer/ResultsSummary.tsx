import React from 'react';
import { translations } from '../../data/translations';
import { Language } from '../../types';

interface ResultsSummaryProps {
  currentLang: Language;
  count: number;
  savedCount: number;
  showSavedOnly: boolean;
  onToggleSavedOnly: () => void;
}

export const ResultsSummary: React.FC<ResultsSummaryProps> = ({
  currentLang,
  count,
  savedCount,
  showSavedOnly,
  onToggleSavedOnly,
}) => {
  const t = translations[currentLang];
  const isTamil = currentLang === 'ta';

  return (
    <div className="w-full px-5 pt-2 pb-1.5 select-none space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        {/* Left: Scheme Count */}
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="text-[#1C2220] font-bold text-[14px] sm:text-[14.5px] shrink-0">
            {count}
          </span>
          <span
            className={`text-[#20231F] font-semibold truncate ${
              isTamil ? 'font-tamil text-[12px] sm:text-[13px]' : 'text-[13.5px] sm:text-[14px]'
            }`}
          >
            {isTamil ? 'திட்டங்கள்' : t.schemesFound}
          </span>
        </div>

        {/* Right: Saved Schemes Counter / Toggle */}
        <button
          type="button"
          onClick={onToggleSavedOnly}
          className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
            isTamil ? 'text-[12px] sm:text-[13px]' : 'text-[13px] sm:text-[13.5px]'
          } ${
            showSavedOnly
              ? 'bg-[#165446] text-white shadow-xs'
              : 'text-[#165446] hover:bg-[#165446]/10 active:scale-95'
          }`}
        >
          {/* Bookmark Icon */}
          <svg
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.2] shrink-0 ${showSavedOnly ? 'fill-white' : 'fill-none'}`}
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
          </svg>

          <span className={isTamil ? 'font-tamil' : ''}>
            {t.saved} ({savedCount})
          </span>
        </button>
      </div>

      {showSavedOnly && (
        <p
          className={`text-[11px] text-[#5F6662] leading-snug ${
            isTamil ? 'font-tamil' : ''
          }`}
        >
          {isTamil
            ? 'சேமித்த திட்டங்கள் இந்தச் சாதனத்தின் உலாவியில் மட்டுமே சேமிக்கப்பட்டுள்ளன; சேவையகத்துடன் ஒத்திசைக்கப்படவில்லை.'
            : 'Saved schemes are stored locally on this device/browser only and are not synced to a server.'}
        </p>
      )}
    </div>
  );
};
