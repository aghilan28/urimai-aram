import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, ChevronRight, Home, Plus, Trash2, Users } from 'lucide-react';
import { HouseholdMember, HouseholdProfile, Language } from '../../types';

interface CreateHouseholdFlowProps {
  currentLang: Language;
  defaultAdminName?: string;
  onCancel: () => void;
  onComplete: (profile: HouseholdProfile, members: HouseholdMember[]) => void;
}

export const CreateHouseholdFlow: React.FC<CreateHouseholdFlowProps> = ({
  currentLang,
  defaultAdminName = '',
  onCancel,
  onComplete,
}) => {
  const isTamil = currentLang === 'ta';
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [error, setError] = useState('');

  // Step 1: Name & Location
  const [householdName, setHouseholdName] = useState(
    defaultAdminName ? `${defaultAdminName}'s Household` : ''
  );
  const [headName, setHeadName] = useState(defaultAdminName);
  const [address, setAddress] = useState('');
  const [stateName, setStateName] = useState('Tamil Nadu');
  const [district, setDistrict] = useState('');
  const [taluk, setTaluk] = useState('');

  // Step 2: Income & Optional Ration Card
  const [annualIncome, setAnnualIncome] = useState('');
  const [hasRationCard, setHasRationCard] = useState(false);
  const [rationCardCategory, setRationCardCategory] = useState<'PHH' | 'NPHH' | 'AAY' | 'NONE'>('PHH');
  const [rationCardNumber, setRationCardNumber] = useState('');

  // Step 3: Initial Members
  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [memberName, setMemberName] = useState('');
  const [memberRelation, setMemberRelation] = useState('Wife');
  const [memberAge, setMemberAge] = useState('');
  const [memberGender, setMemberGender] = useState<'Male' | 'Female' | 'Other'>('Female');
  const [memberPhone, setMemberPhone] = useState('');

  const handleRelationChange = (rel: string) => {
    setMemberRelation(rel);
    if (rel === 'Wife' || rel === 'Mother' || rel === 'Daughter') {
      setMemberGender('Female');
    } else if (rel === 'Husband' || rel === 'Father' || rel === 'Son') {
      setMemberGender('Male');
    }
  };

  const handleNext = () => {
    setError('');
    if (step === 1) {
      if (!householdName.trim() || !headName.trim() || !district.trim()) {
        setError(
          isTamil
            ? 'குடும்பப் பெயர், நிர்வாகி பெயர் மற்றும் மாவட்டத்தை உள்ளிடவும்.'
            : 'Please enter household name, administrator name, and district.'
        );
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (annualIncome === '' || Number(annualIncome) < 0) {
        setError(
          isTamil
            ? 'சரியான ஆண்டு குடும்ப வருமானத்தை உள்ளிடவும்.'
            : 'Please enter a valid annual household income.'
        );
        return;
      }
      setStep(3);
    } else if (step === 3) {
      setStep(4);
    }
  };

  const handleAddInitialMember = () => {
    if (!memberName.trim() || !memberAge) return;
    const newMember: HouseholdMember = {
      id: `m-${Date.now()}`,
      name: memberName.trim(),
      nameTa: memberName.trim(),
      relation: memberRelation,
      relationTa: memberRelation,
      age: Number(memberAge),
      gender: memberGender,
      genderTa: memberGender === 'Male' ? 'ஆண்' : memberGender === 'Female' ? 'பெண்' : 'மற்றவை',
      aadhaarLinked: false,
      phone: memberPhone.replace(/\D/g, '') || undefined,
      status: 'active',
      avatarType:
        memberGender === 'Female' || memberGender === 'Other'
          ? Number(memberAge) < 18
            ? 'girl_daughter'
            : 'female_spouse'
          : Number(memberAge) < 18
          ? 'boy_son'
          : 'male_head',
    };
    setMembers((prev) => [...prev, newMember]);
    setMemberName('');
    setMemberAge('');
    setMemberPhone('');
  };

  const handleConfirm = () => {
    const adminMember: HouseholdMember = {
      id: `m-admin-${Date.now()}`,
      name: headName.trim(),
      nameTa: headName.trim(),
      relation: 'Head / Administrator',
      relationTa: 'குடும்பத் தலைவர் / நிர்வாகி',
      age: 35,
      gender: 'Male',
      genderTa: 'ஆண்',
      aadhaarLinked: false,
      status: 'active',
      avatarType: 'male_head',
    };

    const profile: HouseholdProfile = {
      householdId: `HH-${Math.floor(100000 + Math.random() * 900000)}`,
      householdName: householdName.trim(),
      headName: headName.trim(),
      headNameTa: headName.trim(),
      address: address.trim(),
      state: stateName,
      district: district.trim(),
      districtTa: district.trim(),
      taluk: taluk.trim(),
      talukTa: taluk.trim(),
      annualIncome: Number(annualIncome) || 0,
      hasRationCard,
      rationCardCategory: hasRationCard ? rationCardCategory : 'NONE',
      rationCardNumber: hasRationCard ? rationCardNumber.trim() : '',
      rationCardState: hasRationCard ? stateName : '',
      housingType: 'own',
      areaType: 'rural',
      role: 'admin',
      membershipStatus: 'active',
      inviteCode: `UA-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
    };

    const allMembers = [adminMember, ...members];
    onComplete(profile, allMembers);
  };

  return (
    <div className="px-4 sm:px-5 pt-3 pb-8 space-y-4">
      <button
        type="button"
        onClick={step === 1 ? onCancel : () => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#155B4D] hover:underline cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span className={isTamil ? 'font-tamil' : ''}>
          {step === 1 ? (isTamil ? 'ரத்து செய்' : 'Cancel') : (isTamil ? 'முந்தைய படி' : 'Previous Step')}
        </span>
      </button>

      <div>
        <div className="flex items-center justify-between mb-1">
          <h1 className={`text-xl font-bold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'புதிய குடும்பத்தை உருவாக்கவும்' : 'Create New Household'}
          </h1>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#E8F3EB] text-[#155B4D]">
            {step} / 4
          </span>
        </div>
        <div className="w-full h-1.5 bg-[#E5DFD4] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#155B4D] transition-all duration-300"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[#E5DFD4] p-4 space-y-3.5 shadow-2xs">
        {step === 1 && (
          <>
            <div className="flex items-center gap-2 text-[#155B4D] font-bold text-sm">
              <Home className="w-4 h-4" />
              <span className={isTamil ? 'font-tamil' : ''}>
                {isTamil ? '1. குடும்பம் மற்றும் முகவரி விவரங்கள்' : '1. Household & Location Details'}
              </span>
            </div>

            <div>
              <label className={`block text-xs font-semibold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'குடும்பத்தின் பெயர் *' : 'Household Name *'}
              </label>
              <input
                type="text"
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
                placeholder={isTamil ? 'எ.கா. குமார் குடும்பம்' : 'e.g. Kumar Family'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] text-sm"
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'குடும்ப நிர்வாகி பெயர் *' : 'Household Administrator Name *'}
              </label>
              <input
                type="text"
                value={headName}
                onChange={(e) => setHeadName(e.target.value)}
                placeholder={isTamil ? 'உங்கள் முழுப் பெயர்' : 'Your full name'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] text-sm"
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'முகவரி' : 'Address'}
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={isTamil ? 'தெரு, ஊர்' : 'Street, Village / Town'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={`block text-xs font-semibold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
                  {isTamil ? 'மாவட்டம் *' : 'District *'}
                </label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="Madurai"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] text-sm"
                />
              </div>
              <div>
                <label className={`block text-xs font-semibold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
                  {isTamil ? 'வட்டம் / பகுதி' : 'Taluk / Locality'}
                </label>
                <input
                  type="text"
                  value={taluk}
                  onChange={(e) => setTaluk(e.target.value)}
                  placeholder="Melur"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] text-sm"
                />
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className={`text-sm font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? '2. குடும்ப வருமானம் & குடும்ப அட்டை' : '2. Household Income & Ration Card'}
            </h2>

            <div>
              <label className={`block text-xs font-semibold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'மொத்த ஆண்டு குடும்ப வருமானம் (₹) *' : 'Total Annual Household Income (₹) *'}
              </label>
              <input
                type="number"
                min="0"
                value={annualIncome}
                onChange={(e) => setAnnualIncome(e.target.value)}
                placeholder="96000"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] text-sm"
              />
              <p className={`text-[11px] text-[#6B726A] mt-1 ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil
                  ? 'இது தனிநபர் வருமானம் அல்ல; முழு குடும்பத்தின் ஆண்டு வருமானம்.'
                  : 'This is household-level annual income, not an individual member income.'}
              </p>
            </div>

            <div className="pt-2 border-t border-[#E5DFD4]">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasRationCard}
                  onChange={(e) => setHasRationCard(e.target.checked)}
                  className="w-4 h-4 accent-[#155B4D]"
                />
                <span className={`text-xs font-semibold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
                  {isTamil ? 'குடும்ப அட்டை (Ration Card) உள்ளது (விருப்பத்தேர்வு)' : 'Household has a Ration Card (Optional)'}
                </span>
              </label>
            </div>

            {hasRationCard && (
              <div className="space-y-3 pt-2">
                <div>
                  <label className={`block text-xs font-semibold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
                    {isTamil ? 'குடும்ப அட்டை வகை' : 'Ration Card Category'}
                  </label>
                  <select
                    value={rationCardCategory}
                    onChange={(e) => setRationCardCategory(e.target.value as 'PHH' | 'NPHH' | 'AAY')}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] text-sm"
                  >
                    <option value="PHH">PHH (Priority Household)</option>
                    <option value="NPHH">NPHH (Non-Priority)</option>
                    <option value="AAY">AAY (Antyodaya Anna Yojana)</option>
                  </select>
                </div>
                <div>
                  <label className={`block text-xs font-semibold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
                    {isTamil ? 'குடும்ப அட்டை எண்' : 'Ration Card Number'}
                  </label>
                  <input
                    type="text"
                    value={rationCardNumber}
                    onChange={(e) => setRationCardNumber(e.target.value)}
                    placeholder="03/G/0892415"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] text-sm"
                  />
                </div>
              </div>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <div className="flex items-center gap-2 text-[#155B4D] font-bold text-sm">
              <Users className="w-4 h-4" />
              <span className={isTamil ? 'font-tamil' : ''}>
                {isTamil ? '3. குடும்ப உறுப்பினர்களைச் சேர்க்கவும்' : '3. Add Initial Household Members'}
              </span>
            </div>
            <p className={`text-xs text-[#555B54] ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil
                ? 'நீங்கள் குடும்ப நிர்வாகியாகத் தானாகச் சேர்க்கப்படுவீர்கள். மற்ற உறுப்பினர்களை இங்கே சேர்க்கலாம்.'
                : 'You are automatically included as Household Administrator. Add other members below (optional).'}
            </p>

            <div className="space-y-2.5 bg-[#FBF7EF] p-3 rounded-xl border border-[#E5DFD4]">
              <input
                type="text"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder={isTamil ? 'உறுப்பினர் பெயர்' : 'Member full name'}
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#E5DFD4] text-sm"
              />
              <input
                type="tel"
                inputMode="numeric"
                value={memberPhone}
                onChange={(e) => setMemberPhone(e.target.value)}
                placeholder={isTamil ? 'கைபேசி எண் (விருப்பத்தேர்வு — செயலி இணைப்பிற்கு)' : 'Phone number (optional — for app matching)'}
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#E5DFD4] text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={memberRelation}
                  onChange={(e) => handleRelationChange(e.target.value)}
                  className="px-2.5 py-2 rounded-lg bg-white border border-[#E5DFD4] text-xs"
                >
                  <option value="Wife">{isTamil ? 'மனைவி' : 'Wife'}</option>
                  <option value="Husband">{isTamil ? 'கணவர்' : 'Husband'}</option>
                  <option value="Mother">{isTamil ? 'தாய்' : 'Mother'}</option>
                  <option value="Father">{isTamil ? 'தந்தை' : 'Father'}</option>
                  <option value="Daughter">{isTamil ? 'மகள்' : 'Daughter'}</option>
                  <option value="Son">{isTamil ? 'மகன்' : 'Son'}</option>
                  <option value="Other">{isTamil ? 'மற்றவர்' : 'Other'}</option>
                </select>
                <input
                  type="number"
                  min="0"
                  max="120"
                  value={memberAge}
                  onChange={(e) => setMemberAge(e.target.value)}
                  placeholder={isTamil ? 'வயது' : 'Age'}
                  className="px-2.5 py-2 rounded-lg bg-white border border-[#E5DFD4] text-xs"
                />
              </div>
              {memberRelation === 'Other' && (
                <select
                  value={memberGender}
                  onChange={(e) => setMemberGender(e.target.value as 'Male' | 'Female' | 'Other')}
                  className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#E5DFD4] text-xs"
                >
                  <option value="Female">{isTamil ? 'பெண்' : 'Female'}</option>
                  <option value="Male">{isTamil ? 'ஆண்' : 'Male'}</option>
                  <option value="Other">{isTamil ? 'திருநங்கை / Trans' : 'Trans'}</option>
                </select>
              )}
              <button
                type="button"
                onClick={handleAddInitialMember}
                className="w-full py-2 rounded-lg bg-[#E8F3EB] text-[#155B4D] font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isTamil ? 'உறுப்பினரைச் சேர்' : 'Add Member'}</span>
              </button>
            </div>

            {members.length > 0 && (
              <div className="space-y-2">
                {members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4]">
                    <div>
                      <p className="text-xs font-bold text-[#20231F]">{m.name}</p>
                      <p className="text-[11px] text-[#555B54]">{m.relation} • {m.age} yrs</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMembers((prev) => prev.filter((x) => x.id !== m.id))}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                      aria-label="Remove member"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {step === 4 && (
          <>
            <div className="flex items-center gap-2 text-[#155B4D] font-bold text-sm">
              <CheckCircle2 className="w-4 h-4" />
              <span className={isTamil ? 'font-tamil' : ''}>
                {isTamil ? '4. விவரங்களைச் சரிபார்க்கவும்' : '4. Review & Confirm Household'}
              </span>
            </div>

            <div className="space-y-2 text-xs text-[#20231F] bg-[#FBF7EF] p-3.5 rounded-xl border border-[#E5DFD4]">
              <p><strong>{isTamil ? 'குடும்பப் பெயர்:' : 'Household Name:'}</strong> {householdName}</p>
              <p><strong>{isTamil ? 'நிர்வாகி:' : 'Administrator:'}</strong> {headName}</p>
              <p><strong>{isTamil ? 'இடம்:' : 'Location:'}</strong> {district}{taluk ? `, ${taluk}` : ''}, {stateName}</p>
              <p><strong>{isTamil ? 'ஆண்டு வருமானம்:' : 'Annual Income:'}</strong> ₹{Number(annualIncome).toLocaleString()}</p>
              <p><strong>{isTamil ? 'குடும்ப அட்டை:' : 'Ration Card:'}</strong> {hasRationCard ? `${rationCardCategory}` : (isTamil ? 'இல்லை' : 'Not provided')}</p>
              <p><strong>{isTamil ? 'மொத்த உறுப்பினர்கள்:' : 'Total Members:'}</strong> {1 + members.length}</p>
            </div>
          </>
        )}
      </div>

      {step < 4 ? (
        <button
          type="button"
          onClick={handleNext}
          className={`w-full py-3.5 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer ${isTamil ? 'font-tamil' : ''}`}
        >
          <span>{isTamil ? 'அடுத்த படி' : 'Continue'}</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleConfirm}
          className={`w-full py-3.5 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white font-bold text-sm cursor-pointer ${isTamil ? 'font-tamil' : ''}`}
        >
          {isTamil ? 'குடும்பத்தை உருவாக்கவும்' : 'Confirm & Create Household'}
        </button>
      )}
    </div>
  );
};
