import React, { useState } from 'react';
import { ArrowLeft, Home, Loader2, Search } from 'lucide-react';
import { HouseholdProfile, Language } from '../../types';
import {
  ensureBackendAuth,
  HouseholdLookupResult,
  lookupHouseholdByCode,
  requestJoinHousehold,
} from '../../services/api/backendApi';

interface JoinHouseholdFlowProps {
  currentLang: Language;
  citizenPhone?: string;
  citizenName?: string;
  onCancel: () => void;
  onRequestSubmitted: (pendingProfile: HouseholdProfile) => void;
}

export const JoinHouseholdFlow: React.FC<JoinHouseholdFlowProps> = ({
  currentLang,
  citizenPhone,
  citizenName,
  onCancel,
  onRequestSubmitted,
}) => {
  const isTamil = currentLang === 'ta';
  const [inviteCode, setInviteCode] = useState('');
  const [relation, setRelation] = useState('Member');
  const [error, setError] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [preview, setPreview] = useState<HouseholdLookupResult | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = inviteCode.trim().toUpperCase();
    if (code.length < 4) {
      setError(
        isTamil
          ? 'சரியான குடும்ப அழைப்புக் குறியீட்டை உள்ளிடவும் (எ.கா. UA-A1B2C3).'
          : 'Please enter a valid household invite code (e.g. UA-A1B2C3).'
      );
      return;
    }
    setError('');
    setPreview(null);
    setIsLookingUp(true);
    try {
      await ensureBackendAuth(citizenPhone, citizenName);
      const found = await lookupHouseholdByCode(code);
      setPreview(found);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isTamil
          ? 'இந்த அழைப்புக் குறியீட்டிற்கான குடும்பம் கிடைக்கவில்லை.'
          : 'No household found for this invite code.'
      );
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleSubmitRequest = async () => {
    if (!preview || isSubmitting) return;
    setError('');
    setIsSubmitting(true);
    try {
      await ensureBackendAuth(citizenPhone, citizenName);
      const created = await requestJoinHousehold({
        invite_code: preview.invite_code,
        relation: relation.trim() || 'Member',
      });
      const pendingProfile: HouseholdProfile = {
        householdId: created.household_id || preview.household_id,
        householdName: created.household_name || preview.household_name,
        headName: preview.head_name,
        headNameTa: preview.head_name,
        rationCardNumber: '',
        annualIncome: 0,
        district: created.district || preview.district || '',
        districtTa: created.district || preview.district || '',
        taluk: '',
        talukTa: '',
        housingType: 'own',
        areaType: 'rural',
        role: 'member',
        membershipStatus: 'pending',
        inviteCode: preview.invite_code,
      };
      onRequestSubmitted(pendingProfile);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isTamil
          ? 'சேரக் கோரிக்கையைச் சமர்ப்பிக்க முடியவில்லை.'
          : 'Failed to submit household join request.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="px-4 sm:px-5 pt-3 pb-8 space-y-4">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#155B4D] hover:underline cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span className={isTamil ? 'font-tamil' : ''}>
          {isTamil ? 'திரும்பு' : 'Back'}
        </span>
      </button>

      <div>
        <h1 className={`text-xl font-bold text-[#20231F] mb-1 ${isTamil ? 'font-tamil' : ''}`}>
          {isTamil ? 'ஏற்கனவே உள்ள குடும்பத்தில் சேரவும்' : 'Join Existing Household'}
        </h1>
        <p className={`text-xs text-[#555B54] ${isTamil ? 'font-tamil' : ''}`}>
          {isTamil
            ? 'குடும்ப நிர்வாகி வழங்கிய அழைப்புக் குறியீட்டை உள்ளிடவும்.'
            : 'Enter the invitation code shared by your household administrator.'}
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleLookup} className="bg-white rounded-2xl border border-[#E5DFD4] p-4 space-y-3">
        <label className={`block text-xs font-semibold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
          {isTamil ? 'அழைப்புக் குறியீடு' : 'Household Invitation Code'}
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            placeholder="UA-A1B2C3"
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] text-sm uppercase"
          />
          <button
            type="submit"
            disabled={isLookingUp}
            className="px-4 py-2.5 rounded-xl bg-[#155B4D] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {isLookingUp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>{isTamil ? 'தேடு' : 'Find'}</span>
          </button>
        </div>
      </form>

      {preview && (
        <div className="bg-white rounded-2xl border border-[#CFE4D4] p-4 space-y-3 shadow-2xs">
          <div className="flex items-center gap-2 text-[#155B4D] font-bold text-sm">
            <Home className="w-4 h-4" />
            <span>{preview.household_name}</span>
          </div>
          <div className="text-xs text-[#555B54] space-y-1">
            <p><strong>{isTamil ? 'தலைவர்:' : 'Head:'}</strong> {preview.head_name}</p>
            <p><strong>{isTamil ? 'மாவட்டம்:' : 'Location:'}</strong> {preview.district || preview.state}</p>
            <p><strong>{isTamil ? 'உறுப்பினர்கள்:' : 'Members:'}</strong> {preview.member_count}</p>
          </div>

          <div className="space-y-1">
            <label className={`block text-xs font-semibold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'குடும்ப உறவு' : 'Your Relationship to Household Head'}
            </label>
            <select
              value={relation}
              onChange={(e) => setRelation(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] text-xs text-[#20231F]"
            >
              <option value="Member">Member</option>
              <option value="Spouse">Spouse</option>
              <option value="Son">Son</option>
              <option value="Daughter">Daughter</option>
              <option value="Father">Father</option>
              <option value="Mother">Mother</option>
              <option value="Sibling">Sibling</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <p className={`text-[11px] text-[#6B726A] bg-[#FBF7EF] p-2.5 rounded-lg ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil
              ? 'தனிப்பட்ட தகவல்கள் பாதுகாப்பிற்காக மறைக்கப்பட்டுள்ளன. நிர்வாகி ஒப்புதல் அளித்த பின் முழு விவரங்களும் தெரியும்.'
              : 'Personal details are hidden for privacy until the household administrator approves your request.'}
          </p>
          <button
            type="button"
            onClick={handleSubmitRequest}
            disabled={isSubmitting}
            className={`w-full py-3 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white font-bold text-sm cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2 ${isTamil ? 'font-tamil' : ''}`}
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isTamil ? 'சேரக் கோரிக்கை அனுப்பவும்' : 'Request to Join Household'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
