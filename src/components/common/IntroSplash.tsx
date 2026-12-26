import React, { useEffect, useState } from 'react';
import introLogo from '../../assets/intro-logo.jpg';

interface IntroSplashProps {
  onComplete: () => void;
}

export const IntroSplash: React.FC<IntroSplashProps> = ({ onComplete }) => {
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, 1450);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, 2150);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] bg-white flex items-center justify-center transition-opacity duration-700 ease-in-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <style>{`
        @keyframes urimaiIntroLogo {
          0% {
            opacity: 0;
            transform: scale(0.84) translateY(4px);
          }
          40% {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
          65% {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
          100% {
            opacity: 0;
            transform: scale(0.95) translateY(-6px);
          }
        }
        .urimai-intro-logo {
          animation: urimaiIntroLogo 1.95s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          will-change: transform, opacity;
        }
        @media (prefers-reduced-motion: reduce) {
          .urimai-intro-logo {
            animation: none;
          }
        }
      `}</style>
      <img
        src={introLogo}
        alt="Urimai Aram"
        className="urimai-intro-logo w-[210px] sm:w-[240px] max-w-[68vw] h-auto object-contain select-none"
      />
    </div>
  );
};
