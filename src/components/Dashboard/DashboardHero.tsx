import React from 'react';
import { Language } from '../../types';

interface DashboardHeroProps {
  currentLang: Language;
  citizenName?: string;
}

export const DashboardHero: React.FC<DashboardHeroProps> = ({
  currentLang,
  citizenName,
}) => {
  const isTamil = currentLang === 'ta';
  const displayName = (citizenName || '').trim() || (isTamil ? 'குடிமகன்' : 'Citizen');

  return (
    <section className="relative w-full px-4 sm:px-5 pt-1 pb-3 overflow-hidden select-none">
      {/* Exact Tamil Nadu temple & landscape artwork from reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 bottom-0 w-[56%] sm:w-[50%] flex items-end justify-end overflow-hidden"
      >
        <img
          src="/assets/dashboard_temple_hero.jpg"
          alt=""
          loading="eager"
          decoding="sync"
          className="w-full max-w-[260px] sm:max-w-[320px] h-auto object-contain object-right-bottom"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 88% 88% at 62% 56%, black 58%, transparent 98%)',
            maskImage:
              'radial-gradient(ellipse 88% 88% at 62% 56%, black 58%, transparent 98%)',
          }}
        />
        <div className="absolute left-0 top-0 bottom-0 w-6 bg-gradient-to-r from-[#FBF7E9] to-transparent" />
        <div className="absolute left-0 right-0 top-0 h-4 bg-gradient-to-b from-[#FBF7E9] to-transparent" />
      </div>

      {/* Left Foreground Content */}
      <div className={`relative z-10 space-y-1 ${isTamil ? 'max-w-[56%] sm:max-w-[58%]' : 'max-w-[64%] sm:max-w-[60%]'}`}>
        <h1
          className={`text-[#145B45] font-extrabold tracking-tight leading-tight ${isTamil ? 'font-tamil text-[21px] sm:text-[26px]' : 'text-[22px] sm:text-[27px]'
            }`}
        >
          <span className="block">{isTamil ? 'வணக்கம்,' : 'Welcome,'}</span>
          <span className="block">{`${displayName}! 👋`}</span>
        </h1>

        <p
          className={`text-[#183D32] font-bold ${
            isTamil
              ? 'font-tamil text-xs sm:text-sm leading-[1.65]'
              : 'text-[13.5px] sm:text-[15px] leading-snug'
          }`}
        >
          {isTamil ? (
            <span className="inline-block border-b-[3px] border-[#E8B83F] leading-[1.35]">
              உங்கள் குடும்பம். உங்கள் உரிமைகள். எங்கள் உறுதி.
            </span>
          ) : (
            <>
              <span className="block">Your Family. Your Rights.</span>
              <span className="inline-block border-b-[3px] border-[#E8B83F] leading-[1.15]">
                Our Commitment.
              </span>
            </>
          )}
        </p>

        <p
          className={`text-[#6F766D] text-xs sm:text-[13px] leading-relaxed pt-0.5 ${isTamil ? 'font-tamil' : ''
            }`}
        >
          {isTamil ? (
            <>
              <span className="block">உங்கள் குடும்பத்திற்கான</span>
              <span className="block">நலத்திட்டங்களைக் கண்டறியுங்கள்.</span>
            </>
          ) : (
            <>
              <span className="block">Discover the support</span>
              <span className="block">your family deserves.</span>
            </>
          )}
        </p>
      </div>
    </section>
  );
};
