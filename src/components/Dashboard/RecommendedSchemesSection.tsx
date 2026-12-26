import React from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  GraduationCap,
  HeartPulse,
  Sprout,
  Star,
} from 'lucide-react';
import { Language } from '../../types';

export interface RecommendedDashboardScheme {
  schemeId: string;
  titleEn: string;
  titleTa: string;
  descriptionEn: string;
  descriptionTa: string;
  category: string;
  status: 'relevant' | 'needs_info';
}

interface RecommendedSchemesSectionProps {
  currentLang: Language;
  schemes: RecommendedDashboardScheme[];
  completionPercentage: number;
  isLoading?: boolean;
  onSelectScheme: (schemeId: string) => void;
  onViewAll: () => void;
  onCompleteProfile: () => void;
}

const getCategoryIcon = (category: string) => {
  const c = category.toLowerCase();
  if (c.includes('health') || c.includes('medical')) return HeartPulse;
  if (c.includes('edu') || c.includes('scholar') || c.includes('student')) return GraduationCap;
  if (c.includes('agri') || c.includes('farm')) return Sprout;
  return Building2;
};

export const RecommendedSchemesSection: React.FC<RecommendedSchemesSectionProps> = ({
  currentLang,
  schemes,
  completionPercentage,
  isLoading = false,
  onSelectScheme,
  onViewAll,
  onCompleteProfile,
}) => {
  const isTamil = currentLang === 'ta';

  return (
    <section className="mx-4 sm:mx-5 space-y-2.5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Star className="w-4 h-4 text-[#145B45] fill-[#145B45]" />
          <h2 className={`text-[15px] sm:text-base font-bold text-[#145B45] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'உங்களுக்கான பரிந்துரைகள்' : 'Recommended for You'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className={`inline-flex items-center gap-1 text-xs font-semibold text-[#145B45] hover:underline cursor-pointer ${
            isTamil ? 'font-tamil' : ''
          }`}
        >
          <span>{isTamil ? 'அனைத்தும்' : 'View All'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {completionPercentage < 50 && (
        <div className="bg-[#FFFDF6] border border-[#EFE0AC] rounded-2xl p-3 flex items-center justify-between gap-2">
          <p className={`text-xs text-[#6F766D] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil
              ? 'துல்லியமான பரிந்துரைகளுக்கு உங்கள் சுயவிவரத்தை முழுமையாக்குங்கள்.'
              : 'Complete your profile for more accurate scheme recommendations.'}
          </p>
          <button
            type="button"
            onClick={onCompleteProfile}
            className="shrink-0 text-xs font-bold text-[#145B45] hover:underline cursor-pointer"
          >
            {isTamil ? 'புதுப்பி' : 'Complete'}
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="bg-[#FFFDF6] border border-[#E6E2D5] rounded-2xl p-4 text-xs text-[#6F766D] text-center">
          {isTamil ? 'பரிந்துரைக்கப்பட்ட திட்டங்கள் ஏற்றப்படுகின்றன...' : 'Loading recommended schemes...'}
        </div>
      ) : schemes.length === 0 ? (
        <div className="bg-[#FFFDF6] border border-[#E6E2D5] rounded-2xl p-4 text-center space-y-2">
          <p className={`text-xs text-[#6F766D] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil
              ? 'உங்கள் சுயவிவர விவரங்களைப் புதுப்பித்தவுடன் பொருத்தமான திட்டங்கள் இங்கே தோன்றும்.'
              : 'Update your profile details to unlock personalized scheme recommendations.'}
          </p>
          <button
            type="button"
            onClick={onCompleteProfile}
            className="text-xs font-bold text-[#145B45] hover:underline cursor-pointer"
          >
            {isTamil ? 'சுயவிவரத்தை நிறைவு செய் →' : 'Complete Profile →'}
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {schemes.map((scheme, idx) => {
            const Icon = getCategoryIcon(scheme.category);
            return (
              <div
                key={scheme.schemeId}
                className="bg-[#FFFDF6] border border-[#E6E2D5] rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-[0_1px_4px_rgba(20,91,69,0.04)]"
              >
                <div className="flex items-start gap-3 flex-1 min-w-0 overflow-hidden">
                  <div className="w-11 h-11 rounded-xl bg-[#EAF1DF] flex items-center justify-center text-[#145B45] shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className={`text-[13px] sm:text-sm font-bold text-[#183D32] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
                      {isTamil ? scheme.titleTa : scheme.titleEn}
                    </h3>
                    <p className={`text-[11px] sm:text-xs text-[#6F766D] mt-0.5 line-clamp-1 ${isTamil ? 'font-tamil' : ''}`}>
                      {isTamil ? scheme.descriptionTa : scheme.descriptionEn}
                    </p>
                    <div className="mt-1.5">
                      {scheme.status === 'relevant' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EAF1DF] text-[#145B45] text-[10.5px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{isTamil ? 'பொருத்தமானது' : 'Relevant'}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FDF3D1] text-[#92400E] text-[10.5px] font-bold">
                          <Clock className="w-3 h-3" />
                          <span>{isTamil ? 'விவரம் தேவை' : 'Needs Info'}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectScheme(scheme.schemeId)}
                  className={`shrink-0 self-stretch border-l border-[#E6E0CE] pl-2.5 sm:pl-3 w-[92px] sm:w-[112px] text-left text-[11px] sm:text-xs font-bold text-[#145B45] hover:underline cursor-pointer flex items-center justify-between gap-1 ${
                    isTamil ? 'font-tamil' : ''
                  }`}
                >
                  <span className="leading-tight">
                    {idx === 0
                      ? isTamil
                        ? 'தகுதி சரிபார்'
                        : 'Check Eligibility'
                      : isTamil
                      ? 'மேலும் அறிய'
                      : 'Know More'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
