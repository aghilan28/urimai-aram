import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Phone, ShieldCheck } from 'lucide-react';
import { Language } from '../../types';
import { BrandHeader } from '../BrandHeader';
import { BrandLogo } from '../common/BrandLogo';

interface LoginPageProps {
  currentLang: Language;
  redirectNotice?: boolean;
  onOpenLanguage: () => void;
  onBack: () => void;
  onLoginSuccess: (phone: string, password?: string) => void | Promise<void>;
  onNavigateRegister: () => void;
  onNavigateRecover: () => void;
  onNavigateStaffLogin: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  currentLang,
  redirectNotice = false,
  onOpenLanguage,
  onBack,
  onLoginSuccess,
  onNavigateRegister,
  onNavigateRecover,
  onNavigateStaffLogin,
}) => {
  const isTamil = currentLang === 'ta';
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPhone = phone.replace(/\D/g, '');
    if (cleanedPhone.length < 10) {
      setError(
        isTamil
          ? 'சரியான 10 இலக்க கைபேசி எண்ணை உள்ளிடவும்.'
          : 'Please enter a valid 10-digit phone number.'
      );
      return;
    }
    if (password.length < 4) {
      setError(
        isTamil
          ? 'கடவுச்சொல் குறைந்தது 4 எழுத்துகள் இருக்க வேண்டும்.'
          : 'Password must be at least 4 characters.'
      );
      return;
    }
    setError('');
    void onLoginSuccess(cleanedPhone, password);
  };

  return (
    <div className="w-full max-w-[430px] mx-auto min-h-screen bg-[#FBF7EF] flex flex-col justify-between pb-8">
      <div>
        <BrandHeader currentLang={currentLang} onOpenLanguage={onOpenLanguage} />

        <div className="px-5 pt-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#155B4D] hover:underline mb-4 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className={isTamil ? 'font-tamil' : ''}>
              {isTamil ? 'முகப்புக்குத் திரும்பு' : 'Back'}
            </span>
          </button>

          <div className="flex justify-center mb-3">
            <BrandLogo size="login" />
          </div>

          <h1 className={`text-2xl font-bold text-[#20231F] mb-1.5 ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'குடிமக்கள் உள்நுழைவு' : 'Citizen Sign In'}
          </h1>
          <p className={`text-sm text-[#555B54] mb-5 ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil
              ? 'உங்கள் குடும்ப விவரங்கள் மற்றும் தகுதி மதிப்பீடுகளை அணுக உள்நுழையவும்.'
              : 'Sign in with your phone number and password to access your household profile and eligibility checks.'}
          </p>

          {redirectNotice && (
            <div className="mb-4 p-3 rounded-xl bg-[#FCE8A2]/50 border border-[#E5A824]/40 text-xs text-[#20231F]">
              <span className={isTamil ? 'font-tamil' : ''}>
                {isTamil
                  ? 'தனிப்பயனாக்கப்பட்ட தகுதி சரிபார்ப்பிற்கு உள்நுழைவு தேவை.'
                  : 'Sign in is required to continue to personalized eligibility services.'}
              </span>
            </div>
          )}

          {error && (
            <div role="alert" className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className={`block text-xs font-semibold text-[#20231F] mb-1.5 ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'கைபேசி எண் *' : 'Phone Number *'}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#6B726A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-[#E5DFD4] text-sm text-[#20231F] focus:outline-none focus:border-[#155B4D]"
                />
              </div>
            </div>

            <div>
              <label className={`block text-xs font-semibold text-[#20231F] mb-1.5 ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'கடவுச்சொல் *' : 'Password *'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B726A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-11 py-3 rounded-xl bg-white border border-[#E5DFD4] text-sm text-[#20231F] focus:outline-none focus:border-[#155B4D]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B726A] hover:text-[#20231F] p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onNavigateRecover}
                className={`text-xs font-semibold text-[#155B4D] hover:underline cursor-pointer ${isTamil ? 'font-tamil' : ''}`}
              >
                {isTamil ? 'கடவுச்சொல் மறந்துவிட்டதா?' : 'Forgot password?'}
              </button>
            </div>

            <button
              type="submit"
              className={`w-full py-3.5 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white font-bold text-sm shadow-sm transition-colors cursor-pointer ${isTamil ? 'font-tamil' : ''}`}
            >
              {isTamil ? 'உள்நுழையவும்' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#E5DFD4] text-center space-y-3">
            <p className={`text-sm text-[#555B54] ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'புதிய பயனரா?' : 'New to Urimai Aram?'}{' '}
              <button
                type="button"
                onClick={onNavigateRegister}
                className="font-bold text-[#155B4D] hover:underline cursor-pointer"
              >
                {isTamil ? 'கணக்கு தொடங்கவும்' : 'Create an Account'}
              </button>
            </p>
          </div>
        </div>
      </div>

      <div className="px-5 pt-6 text-center">
        <p className={`text-[11px] text-[#7A8078] ${isTamil ? 'font-tamil' : ''}`}>
          {isTamil
            ? 'முன்னோட்ட செயல்முறை: கடவுச்சொற்கள் உலாவியில் சேமிக்கப்படாது.'
            : 'Frontend demonstration mode: passwords are not stored in browser storage.'}
        </p>
      </div>
    </div>
  );
};
