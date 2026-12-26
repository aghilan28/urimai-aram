import React from 'react';

export const OFFICIAL_LOGO_SRC = '/assets/urimai-aram-logo.webp';
export const OFFICIAL_LOGO_ALT =
  'Urimai Aram official logo featuring a Tamil rural family, temple, agricultural leaves and golden sun rays.';

export type BrandLogoSize = 'header' | 'dashboard' | 'login' | 'register' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  header: 'w-[64px] sm:w-[74px] md:w-[86px] h-auto',
  dashboard: 'w-[64px] sm:w-[74px] md:w-[86px] h-auto',
  login: 'w-[160px] sm:w-[200px] h-auto',
  register: 'w-[155px] sm:w-[190px] h-auto',
  sm: 'w-[64px] h-auto',
  md: 'w-[96px] h-auto',
  lg: 'w-[150px] h-auto',
  xl: 'w-[190px] h-auto',
};

interface BrandLogoProps {
  size?: BrandLogoSize;
  className?: string;
  alt?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'header',
  className = '',
  alt = OFFICIAL_LOGO_ALT,
}) => {
  return (
    <img
      src={OFFICIAL_LOGO_SRC}
      alt={alt}
      className={`${SIZE_CLASSES[size]} object-contain bg-transparent select-none pointer-events-none shrink-0 ${className}`.trim()}
      loading="eager"
      decoding="async"
    />
  );
};

interface BrandLockupProps {
  showSubtitle?: boolean;
}

export const BrandLockup: React.FC<BrandLockupProps> = ({ showSubtitle = true }) => {
  return (
    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
      <BrandLogo size="header" />
      <div className="flex flex-col justify-center min-w-0">
        <span className="font-tamil text-[15px] sm:text-[17px] font-bold text-[#145B45] leading-tight whitespace-nowrap select-none">
          உரிமை அறம்
        </span>
        <span className="text-[11.5px] sm:text-[12.5px] font-extrabold text-[#173B31] tracking-[0.05em] leading-none uppercase mt-0.5 whitespace-nowrap select-none">
          URIMAI ARAM
        </span>
        {showSubtitle && (
          <span className="text-[8px] sm:text-[8.5px] font-semibold text-[#686D65] tracking-[0.03em] uppercase mt-1 leading-none whitespace-nowrap select-none">
            CITIZEN WELFARE PLATFORM
          </span>
        )}
      </div>
    </div>
  );
};
