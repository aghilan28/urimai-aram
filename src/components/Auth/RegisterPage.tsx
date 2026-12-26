import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Phone, User } from 'lucide-react';
import { Language } from '../../types';
import { BrandHeader } from '../BrandHeader';
import { BrandLogo } from '../common/BrandLogo';

interface RegisterPageProps {
  currentLang: Language;
  onOpenLanguage: () => void;
  onBack: () => void;
  onRegisterSuccess: (data: { name: string; phone: string; password: string; preferredLang: Language }) => void | Promise<void>;
  onNavigateLogin: () => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({
  currentLang,
  onOpenLanguage,
  onBack,
  onRegisterSuccess,
  onNavigateLogin,
}) => {
  const isTamil = currentLang === 'ta';
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [preferredLang, setPreferredLang] = useState<Language>(currentLang);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(isTamil ? 'முழுப் பெயரை உள்ளிடவும்.' : 'Please enter your full name.');
      return;
    }
    const cleanedPhone = phone.replace(/\D/g, '');
    if (cleanedPhone.length < 10) {
      setError(isTamil ? 'சரியான 10 இலக்க கைபேசி எண்ணை உள்ளிடவும்.' : 'Please enter a valid 10-digit phone number.');
      return;
    }
    if (password.length < 4) {
      setError(isTamil ? 'கடவுச்சொல் குறைந்தது 4 எழுத்துகள் இருக்க வேண்டும்.' : 'Password must be at least 4 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError(isTamil ? 'கடவுச்சொற்கள் பொருந்தவில்லை.' : 'Passwords do not match.');
      return;
    }
    setError('');
    void onRegisterSuccess({ name: name.trim(), phone: cleanedPhone, password, preferredLang });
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
              {isTamil ? 'திரும்பு' : 'Back'}
            </span>
          </button>

          <div className="flex justify-center mb-3">
            <BrandLogo size="register" />
          </div>

          <h1 className={`text-2xl font-bold text-[#20231F] mb-1.5 ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'புதிய குடிமக்கள் கணக்கு' : 'Create Citizen Account'}
          </h1>
          <p className={`text-sm text-[#555B54] mb-5 ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil
              ? 'உங்கள் சுயவிவரம் மற்றும் குடும்ப விவரங்களைப் பாதுகாப்பாகச் சேமிக்கப் பதிவு செய்யவும்.'
              : 'Register to save your household profile and check scheme eligibility.'}
          </p>

          {error && (
            <div role="alert" className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className={`block text-xs font-semibold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'முழுப் பெயர் *' : 'Full Name *'}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#6B726A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isTamil ? 'உங்கள் பெயர்' : 'Your full name'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E5DFD4] text-sm text-[#20231F] focus:outline-none focus:border-[#155B4D]"
                />
              </div>
            </div>

            <div>
              <label className={`block text-xs font-semibold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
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
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E5DFD4] text-sm text-[#20231F] focus:outline-none focus:border-[#155B4D]"
                />
              </div>
            </div>

            <div>
              <label className={`block text-xs font-semibold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'கடவுச்சொல் *' : 'Password *'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B726A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-white border border-[#E5DFD4] text-sm text-[#20231F] focus:outline-none focus:border-[#155B4D]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B726A] p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className={`block text-xs font-semibold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'கடவுச்சொல்லை உறுதிப்படுத்தவும் *' : 'Confirm Password *'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B726A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E5DFD4] text-sm text-[#20231F] focus:outline-none focus:border-[#155B4D]"
                />
              </div>
            </div>

            <div>
              <label className={`block text-xs font-semibold text-[#20231F] mb-1.5 ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'விருப்ப மொழி' : 'Preferred Language'}
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPreferredLang('ta')}
                  className={`py-2.5 rounded-xl border text-sm font-semibold font-tamil cursor-pointer ${
                    preferredLang === 'ta'
                      ? 'bg-[#155B4D] text-white border-[#155B4D]'
                      : 'bg-white text-[#20231F] border-[#E5DFD4]'
                  }`}
                >
                  தமிழ்
                </button>
                <button
                  type="button"
                  onClick={() => setPreferredLang('en')}
                  className={`py-2.5 rounded-xl border text-sm font-semibold cursor-pointer ${
                    preferredLang === 'en'
                      ? 'bg-[#155B4D] text-white border-[#155B4D]'
                      : 'bg-white text-[#20231F] border-[#E5DFD4]'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            <button
              type="submit"
              className={`w-full py-3.5 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white font-bold text-sm shadow-sm transition-colors cursor-pointer mt-2 ${isTamil ? 'font-tamil' : ''}`}
            >
              {isTamil ? 'கணக்கை உருவாக்கவும்' : 'Create Account'}
            </button>
          </form>

          <p className={`text-sm text-[#555B54] text-center mt-5 ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'ஏற்கனவே கணக்கு உள்ளதா?' : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={onNavigateLogin}
              className="font-bold text-[#155B4D] hover:underline cursor-pointer"
            >
              {isTamil ? 'உள்நுழையவும்' : 'Sign In'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};
