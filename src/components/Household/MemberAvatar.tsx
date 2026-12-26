import React from 'react';

interface MemberAvatarProps {
  avatarType?: 'male_head' | 'female_spouse' | 'boy_son' | 'girl_daughter' | 'generic';
  gender?: 'Male' | 'Female' | 'Other';
  age?: number;
  className?: string;
  name?: string;
}

export const MemberAvatar: React.FC<MemberAvatarProps> = ({
  avatarType,
  gender = 'Male',
  age = 30,
  className = 'w-13 h-13 sm:w-14 sm:h-14',
  name = '',
}) => {
  let effectiveType = avatarType;
  if (!effectiveType || effectiveType === 'generic') {
    if (gender === 'Female' || gender === 'Other') {
      effectiveType = age < 18 ? 'girl_daughter' : 'female_spouse';
    } else {
      effectiveType = age < 18 ? 'boy_son' : 'male_head';
    }
  }

  const isFemale = effectiveType === 'female_spouse' || effectiveType === 'girl_daughter';
  const isChild = effectiveType === 'boy_son' || effectiveType === 'girl_daughter';

  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 select-none bg-[#F5EEE2] flex items-center justify-center ${className}`}
      aria-label={name || (isFemale ? 'Female member' : 'Male member')}
    >
      {!isFemale ? (
        <svg viewBox="0 0 100 100" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="50" cy="50" r="50" fill="#F5EEE2" />
          {/* Shirt */}
          <path d="M20 98 C20 78, 32 72, 50 72 C68 72, 80 78, 80 98 Z" fill={isChild ? '#3A82B5' : '#459A70'} />
          <path d="M42 72 C45 78, 55 78, 58 72 Z" fill={isChild ? '#2C648C' : '#347856'} />
          <path d="M44 64 L50 75 L56 64 Z" fill="#D59B73" />
          {/* Neck */}
          <rect x="44" y="55" width="12" height="15" fill="#D59B73" rx="2" />
          {/* Ears */}
          <ellipse cx="32" cy="48" rx="4.5" ry="6" fill="#D59B73" />
          <ellipse cx="68" cy="48" rx="4.5" ry="6" fill="#D59B73" />
          {/* Face */}
          <ellipse cx="50" cy="48" rx="18" ry="21" fill="#E2A880" />
          {/* Hair */}
          <path d="M32 44 C31 30, 40 22, 50 22 C60 22, 69 30, 68 44 C68 32, 62 26, 50 26 C38 26, 32 32, 32 44 Z" fill="#1E2320" />
          <path d="M31 38 C33 26, 42 21, 50 21 C58 21, 67 25, 69 36 C64 30, 56 28, 50 28 C41 28, 35 32, 31 38 Z" fill="#1E2320" />
          {/* Eyebrows */}
          <path d="M37 40 Q42 38 46 41" stroke="#1E2320" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M54 41 Q58 38 63 40" stroke="#1E2320" strokeWidth="2.2" strokeLinecap="round" />
          {/* Eyes */}
          <circle cx="41.5" cy="46" r="2.2" fill="#1E2320" />
          <circle cx="58.5" cy="46" r="2.2" fill="#1E2320" />
          <circle cx="42.2" cy="45.3" r="0.7" fill="#FFFFFF" />
          <circle cx="59.2" cy="45.3" r="0.7" fill="#FFFFFF" />
          {/* Nose */}
          <path d="M50 45 L48.5 52 L51.5 52" stroke="#BF825C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          {/* Smile */}
          <path d="M43 57 Q50 61.5 57 57" stroke="#8C4E3A" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 100 100" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="50" cy="50" r="50" fill="#F5EEE2" />
          {/* Back hair flowing gracefully behind shoulders */}
          <path
            d="M27 42 C25 22, 36 16, 50 16 C64 16, 75 22, 73 42 C74 56, 72 68, 69 78 L31 78 C28 68, 26 56, 27 42 Z"
            fill="#1E2320"
          />
          {/* Saree / Kurta shoulders */}
          <path d="M19 98 C19 77, 32 71, 50 71 C68 71, 81 77, 81 98 Z" fill={isChild ? '#C96A88' : '#8E3557'} />
          {/* Saree pallu diagonal drape with subtle gold border */}
          <path d="M26 98 L40 72 L56 72 L38 98 Z" fill={isChild ? '#E28AA6' : '#A9466B'} />
          <path d="M40 72 L26 98" stroke="#E5A824" strokeWidth="1.8" opacity="0.85" />
          {/* Neck */}
          <rect x="44" y="56" width="12" height="15" fill="#D59B73" rx="2" />
          {/* Subtle gold necklace */}
          <path d="M41 72 Q50 78 59 72" stroke="#E5A824" strokeWidth="1.8" strokeLinecap="round" />
          {/* Face */}
          <ellipse cx="50" cy="47" rx="17" ry="19.5" fill="#E6AE87" />
          {/* Soft small ear studs */}
          <circle cx="33" cy="50" r="2" fill="#E5A824" />
          <circle cx="67" cy="50" r="2" fill="#E5A824" />
          {/* Soft side-parted front hair framing forehead */}
          <path
            d="M32 45 C31 29, 39 20, 50 20 C61 20, 69 29, 68 45 C65 34, 59 29, 51 28 C44 27.5, 36 33, 32 45 Z"
            fill="#1E2320"
          />
          {/* Small traditional bindi */}
          {!isChild && <circle cx="50" cy="36.5" r="1.4" fill="#9E2A2B" />}
          {/* Soft arched eyebrows */}
          <path d="M38 40.5 Q42 38.5 46 40.5" stroke="#1E2320" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M54 40.5 Q58 38.5 62 40.5" stroke="#1E2320" strokeWidth="1.6" strokeLinecap="round" />
          {/* Warm eyes with subtle shine */}
          <circle cx="42" cy="46" r="2" fill="#1E2320" />
          <circle cx="58" cy="46" r="2" fill="#1E2320" />
          <circle cx="42.7" cy="45.3" r="0.65" fill="#FFFFFF" />
          <circle cx="58.7" cy="45.3" r="0.65" fill="#FFFFFF" />
          {/* Subtle nose */}
          <path d="M50 45 L48.8 51.5 L51.2 51.5" stroke="#C58863" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Warm smile */}
          <path d="M44 56 Q50 60 56 56" stroke="#9B4D46" strokeWidth="1.7" strokeLinecap="round" />
          {/* Subtle cheek blush */}
          <ellipse cx="38.5" cy="52" rx="3" ry="1.8" fill="#D98880" opacity="0.28" />
          <ellipse cx="61.5" cy="52" rx="3" ry="1.8" fill="#D98880" opacity="0.28" />
        </svg>
      )}
    </div>
  );
};
