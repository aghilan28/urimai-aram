import React from 'react';
import { ArrowRight, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { Language } from '../../types';

interface WelfareSnapshotCardProps {
  currentLang: Language;
  completionPercentage: number;
  identifiedCount: number;
  availableToExploreCount: number;
  needsInfoCount: number;
  isLoading?: boolean;
  onExploreSchemes: () => void;
  onUpdateProfile?: () => void;
}

export const WelfareSnapshotCard: React.FC<WelfareSnapshotCardProps> = ({
  currentLang,
  completionPercentage,
  identifiedCount,
  availableToExploreCount,
  needsInfoCount,
  isLoading = false,
  onExploreSchemes,
  onUpdateProfile,
}) => {
  const isTamil = currentLang === 'ta';
  const clampedPct = Math.max(0, Math.min(100, Math.round(completionPercentage)));
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clampedPct / 100) * circumference;

  return (
    <section
      aria-label="Your Family's Welfare Snapshot"
      className="mx-4 sm:mx-5 bg-[#EAF1DF] border border-[#D4E2C6] rounded-3xl p-4 sm:p-5 shadow-[0_2px_10px_rgba(20,91,69,0.04)]"
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-2 mb-3.5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#E8B83F] fill-[#E8B83F] shrink-0" />
          <h2 className={`text-[15px] sm:text-base font-bold text-[#145B45] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'உங்கள் குடும்ப நலச் சுருக்கம்' : "Your Family's Welfare Snapshot"}
          </h2>
        </div>
      </div>

      {/* Metrics Row: 3 columns on sm+, clean responsive layout on narrow mobile */}
      {isLoading ? (
        <div className="py-6 text-center text-xs text-[#6F766D] font-medium">
          {isTamil ? 'தகுதி விவரங்கள் கணக்கிடப்படுகின்றன...' : 'Calculating your welfare snapshot...'}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-0 items-stretch mb-4">
          {/* 1. Profile Completion Ring (clickable only when incomplete) */}
          <button
            type="button"
            disabled={clampedPct >= 100}
            onClick={clampedPct < 100 ? onUpdateProfile : undefined}
            className={`flex flex-col items-center justify-center border-r border-[#D4E2C6] px-2 sm:px-3 transition-all ${
              clampedPct < 100
                ? 'cursor-pointer hover:opacity-90 active:scale-[0.98]'
                : 'cursor-default'
            }`}
          >
            <div className="relative w-[68px] h-[68px] sm:w-[76px] sm:h-[76px] flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 72 72">
                <circle
                  cx="36"
                  cy="36"
                  r={radius}
                  fill="none"
                  stroke="#D4E2C6"
                  strokeWidth="6"
                />
                <circle
                  cx="36"
                  cy="36"
                  r={radius}
                  fill="none"
                  stroke="#145B45"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <span className="absolute text-sm sm:text-base font-extrabold text-[#145B45]">
                {clampedPct}%
              </span>
            </div>
            <span className={`text-[11px] font-semibold text-[#183D32] mt-1 text-center leading-tight ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'சுயவிவரம்' : 'Profile Complete'}
            </span>
          </button>

          {/* 2. Schemes Identified */}
          <div className="flex flex-col items-center justify-center border-r border-[#D4E2C6] px-1">
            <span className="text-[28px] sm:text-[34px] font-extrabold text-[#145B45] leading-none tracking-tight">
              {String(identifiedCount).padStart(2, '0')}
            </span>
            <span className={`text-[11px] font-semibold text-[#183D32] mt-1.5 text-center leading-tight ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'திட்டங்கள் அடையாளம்' : 'Schemes Identified'}
            </span>
          </div>

          {/* 3. Applications & Additional Info */}
          <div className="flex flex-col justify-center gap-2 pl-1">
            <div className="flex items-start gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#145B45] shrink-0 mt-0.5" />
              <p className={`text-[11px] sm:text-xs text-[#183D32] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
                <strong className="font-bold">{availableToExploreCount}</strong>{' '}
                {isTamil ? 'திட்டங்கள் பார்க்கலாம்' : 'applications available to explore'}
              </p>
            </div>
            <div className="flex items-start gap-1.5">
              <Clock className="w-4 h-4 text-[#E8B83F] shrink-0 mt-0.5" />
              <p className={`text-[11px] sm:text-xs text-[#183D32] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
                <strong className="font-bold">{needsInfoCount}</strong>{' '}
                {isTamil ? 'கூடுதல் தகவல் தேவை' : 'need additional information'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Primary CTA */}
      <button
        type="button"
        onClick={onExploreSchemes}
        className={`w-full py-2.5 sm:py-3 rounded-full bg-[#145B45] hover:bg-[#0D4737] active:scale-[0.99] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs ${
          isTamil ? 'font-tamil' : ''
        }`}
      >
        <span>{isTamil ? 'உங்கள் திட்டங்களைப் பார்க்கவும்' : 'Explore Your Schemes'}</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </section>
  );
};
