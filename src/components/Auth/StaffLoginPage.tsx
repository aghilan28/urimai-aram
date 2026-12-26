import React, { useState } from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Language } from '../../types';
import { UserRole } from '../../utils/demoAuth';
import { BrandHeader } from '../BrandHeader';

interface StaffLoginPageProps {
  currentLang: Language;
  onOpenLanguage: () => void;
  onBack: () => void;
  onStaffLogin: (role: Extract<UserRole, 'operator' | 'admin' | 'reviewer'>, staffId: string) => void;
}

export const StaffLoginPage: React.FC<StaffLoginPageProps> = ({
  currentLang,
  onOpenLanguage,
  onBack,
  onStaffLogin,
}) => {
  const isTamil = currentLang === 'ta';
  const [selectedRole, setSelectedRole] = useState<'operator' | 'admin' | 'reviewer'>('operator');
  const [staffId, setStaffId] = useState('TN-STAFF-001');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStaffLogin(selectedRole, staffId.trim() || 'TN-STAFF-001');
  };

  return (
    <div className="w-full max-w-[430px] mx-auto min-h-screen bg-[#FBF7EF] flex flex-col pb-8">
      <BrandHeader currentLang={currentLang} onOpenLanguage={onOpenLanguage} />

      <div className="px-5 pt-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#155B4D] hover:underline mb-4 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className={isTamil ? 'font-tamil' : ''}>
            {isTamil ? 'குடிமக்கள் உள்நுழைவுக்குத் திரும்பு' : 'Back to Citizen Sign In'}
          </span>
        </button>

        <div className="flex items-center gap-2 mb-2">
          <ShieldCheck className="w-5 h-5 text-[#155B4D]" />
          <h1 className={`text-xl font-bold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'பணியாளர் உள்நுழைவு (முன்னோட்டம்)' : 'Staff Portal Sign In (Demo)'}
          </h1>
        </div>
        <p className={`text-xs text-[#555B54] mb-5 ${isTamil ? 'font-tamil' : ''}`}>
          {isTamil
            ? 'அங்கீகரிக்கப்பட்ட பணியாளர்கள் மற்றும் நிர்வாகிகளுக்கான முன்னோட்ட நுழைவு.'
            : 'Demonstration entry for authorized Operators, Reviewers, and Administrators.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 bg-white p-5 rounded-2xl border border-[#E5DFD4]">
          <div>
            <label className={`block text-xs font-semibold text-[#20231F] mb-1.5 ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'பணிப் பொறுப்பு' : 'Staff Role'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['operator', 'reviewer', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSelectedRole(r)}
                  className={`py-2 px-2 rounded-xl border text-xs font-bold capitalize cursor-pointer ${
                    selectedRole === r
                      ? 'bg-[#155B4D] text-white border-[#155B4D]'
                      : 'bg-[#FBF7EF] text-[#20231F] border-[#E5DFD4]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={`block text-xs font-semibold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'பணியாளர் எண்' : 'Staff ID'}
            </label>
            <input
              type="text"
              value={staffId}
              onChange={(e) => setStaffId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] text-sm text-[#20231F]"
            />
          </div>

          <button
            type="submit"
            className={`w-full py-3 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white font-bold text-sm cursor-pointer ${isTamil ? 'font-tamil' : ''}`}
          >
            {isTamil ? 'பணியாளர் முகப்பிற்குச் செல்லவும்' : 'Enter Staff Portal'}
          </button>
        </form>
      </div>
    </div>
  );
};
