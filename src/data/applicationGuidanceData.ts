import { schemesData } from './schemes';

export type DocumentCheckStatus =
  | 'not_uploaded'
  | 'uploaded'
  | 'processing'
  | 'checks_completed'
  | 'needs_attention'
  | 'processing_failed';

export interface ProcessingStageInfo {
  id: number;
  labelEn: string;
  labelTa: string;
}

export const DOCUMENT_PROCESSING_STAGES: ProcessingStageInfo[] = [
  { id: 1, labelEn: 'Document uploaded', labelTa: 'ஆவணம் பதிவேற்றப்பட்டது' },
  { id: 2, labelEn: 'File validation completed', labelTa: 'கோப்பு சரிபார்ப்பு நிறைவு' },
  { id: 3, labelEn: 'Document type identified', labelTa: 'ஆவண வகை அடையாளம் காணப்பட்டது' },
  { id: 4, labelEn: 'Simulated text extraction completed', labelTa: 'மாதிரி உரை பிரித்தெடுப்பு நிறைவு' },
  { id: 5, labelEn: 'Readability check completed', labelTa: 'வாசிப்புத்திறன் சரிபார்ப்பு நிறைவு' },
  { id: 6, labelEn: 'Information consistency check completed', labelTa: 'தகவல் ஒத்திசைவு சரிபார்ப்பு நிறைவு' },
  { id: 7, labelEn: 'Document readiness checks completed', labelTa: 'ஆவணத் தயார்நிலை சரிபார்ப்பு நிறைவு' },
];

export const ALLOWED_DOC_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const MAX_DOC_SIZE_MB = 5;
export const MAX_DOC_SIZE_BYTES = MAX_DOC_SIZE_MB * 1024 * 1024;

export interface SchemeDocumentRequirement {
  id: string;
  docKey: string;
  titleEn: string;
  titleTa: string;
  descEn: string;
  descTa: string;
  mandatory: boolean;
  acceptedFormats: string;
  issuingAuthorityEn: string;
  issuingAuthorityTa: string;
  requiresUpload?: boolean;
}

export interface UploadedDocumentState {
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  previewUrl?: string;
  status: DocumentCheckStatus;
  currentStage: number;
  extractedSummaryEn?: string;
  extractedSummaryTa?: string;
  issueEn?: string;
  issueTa?: string;
  correctionEn?: string;
  correctionTa?: string;
}

export interface ApplicationTutorialStep {
  stepNumber: number;
  titleEn: string;
  titleTa: string;
  descriptionEn: string;
  descriptionTa: string;
  documentReminderEn?: string;
  documentReminderTa?: string;
  warningEn?: string;
  warningTa?: string;
}

export interface SchemeApplicationGuidance {
  schemeId: string;
  schemeNameEn: string;
  schemeNameTa: string;
  departmentEn: string;
  departmentTa: string;
  applicationMode: 'online' | 'offline' | 'service_centre';
  applicationModeLabelEn: string;
  applicationModeLabelTa: string;
  officialUrl: string | null;
  lastVerifiedEn: string;
  lastVerifiedTa: string;
  officeLocationEn?: string;
  officeLocationTa?: string;
  tutorialSteps: ApplicationTutorialStep[];
}

export function isNonFileRequirement(title: string): boolean {
  const lower = title.toLowerCase();
  const hasNumberOrId = /\b(number|no\.|mobile|phone|email|otp|pin|code)\b/.test(lower);
  const hasDocumentNoun = /\b(card|certificate|passbook|bill|patta|chitta|adangal|record|slip|receipt|letter|proof|copy|document|statement|order|application|form)\b/.test(lower);
  return hasNumberOrId && !hasDocumentNoun;
}

export function getSchemeDocuments(schemeId: string): SchemeDocumentRequirement[] {
  const scheme = schemesData.find((s) => s.schemeId === schemeId);
  if (!scheme) return [];

  if (scheme.documentCardsEn && scheme.documentCardsEn.length > 0) {
    return scheme.documentCardsEn.map((doc, idx) => {
      const taDoc = scheme.documentCardsTa?.[idx];
      const lowerTitle = doc.title.toLowerCase();
      return {
        id: `${schemeId}-doc-${idx + 1}`,
        docKey: lowerTitle.includes('ration')
          ? 'ration'
          : lowerTitle.includes('aadhaar')
          ? 'aadhaar'
          : lowerTitle.includes('income')
          ? 'income'
          : lowerTitle.includes('community')
          ? 'community'
          : lowerTitle.includes('bank')
          ? 'bank'
          : lowerTitle.includes('patta')
          ? 'patta'
          : `doc-${idx + 1}`,
        titleEn: doc.title,
        titleTa: taDoc?.title || doc.title,
        descEn: doc.desc,
        descTa: taDoc?.desc || doc.desc,
        mandatory: idx < 3,
        acceptedFormats: isNonFileRequirement(doc.title) ? 'Reference / Number Only (No file upload needed)' : 'PDF, JPG, PNG (Max 5 MB)',
        issuingAuthorityEn: scheme.departmentEn || scheme.administeringAuthority,
        issuingAuthorityTa: scheme.departmentTa || scheme.administeringAuthorityTa,
        requiresUpload: !isNonFileRequirement(doc.title),
      };
    });
  }

  return (scheme.documentsEn || []).map((docName, idx) => ({
    id: `${schemeId}-doc-${idx + 1}`,
    docKey: `doc-${idx + 1}`,
    titleEn: docName,
    titleTa: scheme.documentsTa?.[idx] || docName,
    descEn: `Required supporting document for ${scheme.schemeName}.`,
    descTa: `${scheme.schemeNameTa} திட்டத்திற்கான ஆதார ஆவணம்.`,
    mandatory: idx < 3,
    acceptedFormats: 'PDF, JPG, PNG (Max 5 MB)',
    issuingAuthorityEn: scheme.administeringAuthority,
    issuingAuthorityTa: scheme.administeringAuthorityTa,
  }));
}

export function getMockExtractionSummary(docTitleEn: string, docTitleTa: string, citizenName?: string) {
  const displayName = citizenName?.trim() || 'Demo Citizen';
  return {
    summaryEn: `Demo OCR: Identified "${docTitleEn}" • Name field present (${displayName}) • Date/number format detected. (Not government verified.)`,
    summaryTa: `மாதிரி OCR: "${docTitleTa}" அடையாளம் காணப்பட்டது • பெயர் (${displayName}) • வடிவம் சரிபார்க்கப்பட்டது. (அரசு சரிபார்ப்பு அல்ல.)`,
  };
}

export function getSchemeApplicationGuidance(schemeId: string): SchemeApplicationGuidance | null {
  const scheme = schemesData.find((s) => s.schemeId === schemeId);
  if (!scheme) return null;

  const isOfflineOnly =
    schemeId === 'kkn-housing' ||
    (scheme.portalDescEn?.toLowerCase().includes('visit') && !scheme.sourceUrl);

  const onlineSteps: ApplicationTutorialStep[] = [
    {
      stepNumber: 1,
      titleEn: 'Visit the official application portal',
      titleTa: 'அதிகாரப்பூர்வ விண்ணப்ப இணையதளத்தைத் திறக்கவும்',
      descriptionEn: scheme.sourceUrl
        ? `Open the configured official portal (${scheme.sourceUrl}) in your browser.`
        : 'Confirm the correct official portal at your nearest e-Sevai centre or department office.',
      descriptionTa: scheme.sourceUrl
        ? `உங்கள் உலாவியில் அதிகாரப்பூர்வ இணையதளத்தை (${scheme.sourceUrl}) திறக்கவும்.`
        : 'அருகிலுள்ள இ-சேவை மையம் அல்லது துறை அலுவலகத்தில் அதிகாரப்பூர்வ இணையதளத்தை உறுதிப்படுத்தவும்.',
    },
    {
      stepNumber: 2,
      titleEn: 'Register or sign in',
      titleTa: 'பதிவு செய்யவும் அல்லது உள்நுழையவும்',
      descriptionEn: 'Use your registered mobile number or citizen account as required by the official portal.',
      descriptionTa: 'அதிகாரப்பூர்வ இணையதளம் கோரும் படி உங்கள் கைபேசி எண் அல்லது குடிமக்கள் கணக்கைக் கொண்டு உள்நுழையவும்.',
      warningEn: 'Never share your OTP or password with unauthorized third parties.',
      warningTa: 'உங்கள் OTP அல்லது கடவுச்சொல்லை அங்கீகாரமற்றவர்களிடம் பகிர வேண்டாம்.',
    },
    {
      stepNumber: 3,
      titleEn: 'Enter personal and household details',
      titleTa: 'தனிப்பட்ட மற்றும் குடும்ப விவரங்களை உள்ளிடவும்',
      descriptionEn: 'Fill in your name, address, district, household income, and family member details carefully matching your documents.',
      descriptionTa: 'உங்கள் பெயர், முகவரி, மாவட்டம், குடும்ப வருமானம் மற்றும் உறுப்பினர் விவரங்களை ஆவணங்களுடன் பொருந்துமாறு உள்ளிடவும்.',
    },
    {
      stepNumber: 4,
      titleEn: 'Upload the required documents',
      titleTa: 'தேவையான ஆவணங்களைப் பதிவேற்றவும்',
      descriptionEn: 'Upload clear scans or photos of each mandatory document within the portal’s file-size limit.',
      descriptionTa: 'அனைத்து கட்டாய ஆவணங்களின் தெளிவான நகல்களை இணையதளத்தின் கோப்பு அளவு வரம்பிற்குள் பதிவேற்றவும்.',
      documentReminderEn: (scheme.documentsEn || []).join(', '),
      documentReminderTa: (scheme.documentsTa || []).join(', '),
    },
    {
      stepNumber: 5,
      titleEn: 'Review the application before submitting',
      titleTa: 'சமர்ப்பிக்கும் முன் விண்ணப்பத்தைச் சரிபார்க்கவும்',
      descriptionEn: 'Check spelling of names, income figures, and uploaded attachments before clicking final submit.',
      descriptionTa: 'இறுதிச் சமர்ப்பிப்பிற்கு முன் பெயர், வருமானம் மற்றும் இணைக்கப்பட்ட ஆவணங்களைக் கவனமாகச் சரிபார்க்கவும்.',
    },
    {
      stepNumber: 6,
      titleEn: 'Submit and save acknowledgement',
      titleTa: 'சமர்ப்பித்து ஒப்புகை எண்ணைச் சேமிக்கவும்',
      descriptionEn: 'Download or note down the application reference number/receipt provided by the official portal for status tracking.',
      descriptionTa: 'விண்ணப்பத்தின் நிலையைக் கண்காணிக்க இணையதளம் வழங்கும் ஒப்புகை எண்ணை அல்லது ரசீதைச் சேமித்து வைக்கவும்.',
    },
  ];

  const offlineSteps: ApplicationTutorialStep[] = [
    {
      stepNumber: 1,
      titleEn: 'Visit the designated government office or e-Sevai centre',
      titleTa: 'குறிப்பிட்ட அரசு அலுவலகம் அல்லது இ-சேவை மையத்திற்குச் செல்லவும்',
      descriptionEn: `Approach the ${scheme.administeringAuthority} office, VAO/Tahsildar office, or authorized e-Sevai centre during working hours.`,
      descriptionTa: `${scheme.administeringAuthorityTa} அலுவலகம், கிராம நிர்வாக அலுவலர் (VAO) / வட்டாட்சியர் அலுவலகம் அல்லது இ-சேவை மையத்தை அணுகவும்.`,
    },
    {
      stepNumber: 2,
      titleEn: 'Carry all original and photocopy documents',
      titleTa: 'அனைத்து அசல் மற்றும் நகல் ஆவணங்களையும் எடுத்துச் செல்லவும்',
      descriptionEn: 'Bring both originals (for verification) and clear photocopies (for submission).',
      descriptionTa: 'சரிபார்ப்பிற்கு அசல் ஆவணங்களையும் சமர்ப்பிப்பதற்குத் தெளிவான நகல்களையும் எடுத்துச் செல்லவும்.',
      documentReminderEn: (scheme.documentsEn || []).join(', '),
      documentReminderTa: (scheme.documentsTa || []).join(', '),
    },
    {
      stepNumber: 3,
      titleEn: 'Complete the official application form',
      titleTa: 'அதிகாரப்பூர்வ விண்ணப்பப் படிவத்தைப் பூர்த்தி செய்யவும்',
      descriptionEn: 'Request the official scheme form and enter your personal and household details accurately.',
      descriptionTa: 'அதிகாரப்பூர்வ படிவத்தைப் பெற்று உங்கள் தனிப்பட்ட மற்றும் குடும்ப விவரங்களைச் சரியாகப் பூர்த்தி செய்யவும்.',
    },
    {
      stepNumber: 4,
      titleEn: 'Submit and collect your stamped receipt',
      titleTa: 'சமர்ப்பித்து முத்திரையிடப்பட்ட ரசீதைப் பெறவும்',
      descriptionEn: 'Submit the form with photocopies and keep the acknowledgement slip/reference number safely.',
      descriptionTa: 'படிவம் மற்றும் நகல்களைச் சமர்ப்பித்து ஒப்புகை ரசீது / குறிப்பு எண்ணைப் பாதுகாப்பாக வைத்திருக்கவும்.',
    },
  ];

  return {
    schemeId: scheme.schemeId,
    schemeNameEn: scheme.officialName || scheme.schemeName,
    schemeNameTa: scheme.officialNameTa || scheme.schemeNameTa,
    departmentEn: scheme.departmentEn || scheme.administeringAuthority,
    departmentTa: scheme.departmentTa || scheme.administeringAuthorityTa,
    applicationMode: isOfflineOnly ? 'offline' : 'online',
    applicationModeLabelEn: isOfflineOnly ? 'Offline / Authorized Service Centre' : 'Online Portal / e-Sevai Centre',
    applicationModeLabelTa: isOfflineOnly ? 'நேரடி / அங்கீகரிக்கப்பட்ட சேவை மையம்' : 'இணையதளம் / இ-சேவை மையம்',
    officialUrl: (() => {
      const raw = (scheme.sourceUrl || '').trim();
      if (!raw) return null;
      if (/^https?:\/\//i.test(raw)) return raw;
      if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(raw)) return `https://${raw}`;
      return null;
    })(),
    lastVerifiedEn: scheme.sourceLastVerified || 'Needs verification',
    lastVerifiedTa: scheme.lastUpdatedDateTa || scheme.sourceLastVerified || 'சரிபார்ப்பு தேவை',
    officeLocationEn: 'Nearest e-Sevai Centre or District Department Office',
    officeLocationTa: 'அருகிலுள்ள இ-சேவை மையம் அல்லது மாவட்ட துறை அலுவலகம்',
    tutorialSteps: isOfflineOnly ? offlineSteps : onlineSteps,
  };
}
