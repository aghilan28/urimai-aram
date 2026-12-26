import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  Info,
  MapPin,
  X,
} from 'lucide-react';
import { AssistedEligibilityContent } from '../../data/assistedEligibilityData';
import { Language } from '../../types';

interface AssistedEligibilityPanelProps {
  currentLang: Language;
  content: AssistedEligibilityContent;
  onAnswerNow: () => void;
  onCheckDocuments: () => void;
  onAnswerLater: () => void;
  onClose: () => void;
}

export const AssistedEligibilityPanel: React.FC<AssistedEligibilityPanelProps> = ({
  currentLang,
  content,
  onAnswerNow,
  onCheckDocuments,
  onAnswerLater,
  onClose,
}) => {
  const isTamil = currentLang === 'ta';
  const [showHelpDetails, setShowHelpDetails] = useState(false);
  const hasRelevantDocs = content.documents.length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isTamil ? 'தகுதி உதவி' : 'Assisted Eligibility'}
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full max-w-[430px] max-h-[90vh] overflow-y-auto bg-[#FBF7EF] rounded-t-3xl sm:rounded-2xl border border-[#E5DFD4] p-5 space-y-3.5 shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#FCE8A2]/70 text-[#7A5200] flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#155B4D]">
                {isTamil ? 'உதவியுடன் தகுதி மதிப்பீடு' : 'Assisted Eligibility'}
              </p>
              <h2 className={`text-base font-bold text-[#20231F] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? content.titleTa : content.titleEn}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close assistance panel"
            className="p-1.5 rounded-full hover:bg-[#E5DFD4]/60 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Note */}
        <div className="p-2.5 rounded-xl bg-[#FFF5D9] border border-[#E5A824]/50 text-xs text-[#7A5200] font-medium">
          <span className={isTamil ? 'font-tamil' : ''}>
            {isTamil
              ? 'இந்தக் கேள்வி "சரிபார்க்கப்படவில்லை" (UNVERIFIED) எனச் சேமிக்கப்பட்டுள்ளது. இது "ஆம்" அல்லது "இல்லை" என எடுத்துக்கொள்ளப்படாது.'
              : 'Saved as UNVERIFIED. Selecting "Not Sure" is never treated as Yes or No.'}
          </span>
        </div>

        {/* Section A — Understand the question */}
        <section className="bg-white rounded-xl border border-[#E5DFD4] p-3.5 space-y-1">
          <h3 className={`text-xs font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'A. கேள்வியைப் புரிந்துகொள்ளுங்கள்' : 'A. Understand the question'}
          </h3>
          <p className={`text-xs text-[#4A524A] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? content.meaningTa : content.meaningEn}
          </p>
        </section>

        {/* Section B — Why it matters / situation guidance */}
        <section className="bg-white rounded-xl border border-[#E5DFD4] p-3.5 space-y-1">
          <h3 className={`text-xs font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'B. இது ஏன் முக்கியம்?' : 'B. Why this condition matters'}
          </h3>
          <p className={`text-xs text-[#4A524A] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? content.whyRequiredTa : content.whyRequiredEn}
          </p>
        </section>

        {/* Section C — How can I find this information? */}
        <section className="bg-white rounded-xl border border-[#E5DFD4] p-3.5 space-y-1">
          <h3 className={`text-xs font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'C. இந்தத் தகவலை எவ்வாறு கண்டறிவது?' : 'C. How can I find this information?'}
          </h3>
          <p className={`text-xs text-[#4A524A] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? content.howToFindTa : content.howToFindEn}
          </p>
        </section>

        {/* Section D — Documents (ONLY when relevant!) */}
        {hasRelevantDocs && (
          <section className="bg-white rounded-xl border border-[#E5DFD4] p-3.5 space-y-2">
            <h3 className={`text-xs font-bold text-[#155B4D] flex items-center gap-1.5 ${isTamil ? 'font-tamil' : ''}`}>
              <FileText className="w-3.5 h-3.5" />
              <span>{isTamil ? 'D. உதவக்கூடிய ஆவணங்கள் (விருப்பம் / ஆதாரம்)' : 'D. Relevant supporting documents'}</span>
            </h3>
            {content.documents.map((doc) => (
              <div key={doc.nameEn} className="bg-[#FBF7EF] rounded-lg p-2.5 text-xs space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-[#20231F]">{isTamil ? doc.nameTa : doc.nameEn}</p>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#E8F3EB] text-[#155B4D]">
                    {doc.requirementType === 'required'
                      ? isTamil
                        ? 'கட்டாயம்'
                        : 'Required'
                      : isTamil
                      ? 'உதவும்'
                      : 'Helpful'}
                  </span>
                </div>
                <p className="text-[#555B54]">{isTamil ? doc.reasonTa : doc.reasonEn}</p>
                <p className="text-[11px] text-[#6B726A]">
                  <strong>{isTamil ? 'பெறும் இடம்:' : 'Where to get:'}</strong>{' '}
                  {isTamil ? doc.whereToGetTa : doc.whereToGetEn}
                </p>
              </div>
            ))}
          </section>
        )}

        {/* Section E — What if I do not have the information? */}
        <section className="bg-white rounded-xl border border-[#E5DFD4] p-3.5 space-y-1">
          <h3 className={`text-xs font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'E. தகவல் இல்லையென்றால் என்ன செய்வது?' : 'E. What if I do not have this information?'}
          </h3>
          <p className={`text-xs text-[#4A524A] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil
              ? 'நீங்கள் குடும்ப உறுப்பினரிடம் கேட்டு, இந்தக் கேள்வியைச் சேமித்து வைத்துவிட்டு பின்னர் பதிலளிக்கலாம்.'
              : 'You can check with a household member, save this question for later, and continue reviewing other criteria.'}
          </p>
        </section>

        {/* Expandable Office Guidance */}
        {showHelpDetails && (
          <div className="p-3 rounded-xl bg-[#E8F3EB] border border-[#155B4D]/30 flex items-start gap-2 text-xs text-[#20231F]">
            <MapPin className="w-4 h-4 text-[#155B4D] shrink-0 mt-0.5" />
            <p className={`leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? content.helpGuidanceTa : content.helpGuidanceEn}
            </p>
          </div>
        )}

        {/* Section F — Contextually Appropriate Next Actions */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={onAnswerNow}
            className={`w-full py-3 rounded-xl bg-[#155B4D] hover:bg-[#10483D] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
              isTamil ? 'font-tamil' : ''
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isTamil ? 'இப்போது புரிந்தது, பதிலளிக்கிறேன்' : 'I understand now'}</span>
          </button>

          {hasRelevantDocs && (
            <button
              type="button"
              onClick={onCheckDocuments}
              className={`w-full py-2.5 rounded-xl bg-white border border-[#155B4D] text-[#155B4D] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                isTamil ? 'font-tamil' : ''
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isTamil ? 'தொடர்புடைய ஆவணங்கள் உள்ளன' : 'I have the relevant document'}</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onAnswerLater}
              className={`py-2.5 px-2 rounded-xl bg-white border border-[#E5DFD4] text-[#20231F] font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer ${
                isTamil ? 'font-tamil' : ''
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{isTamil ? 'பின்னர் பதிலளிப்பேன்' : "I'll answer later"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowHelpDetails((v) => !v)}
              className={`py-2.5 px-2 rounded-xl bg-white border border-[#E5DFD4] text-[#155B4D] font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer ${
                isTamil ? 'font-tamil' : ''
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              <span>{isTamil ? 'எங்கே உதவி பெறுவது?' : 'Help me find it'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
