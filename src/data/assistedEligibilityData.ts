export interface AssistedHelpDocument {
  nameEn: string;
  nameTa: string;
  reasonEn: string;
  reasonTa: string;
  requirementType: 'required' | 'helpful';
  whereToGetEn: string;
  whereToGetTa: string;
}

export interface AssistedEligibilityContent {
  questionId: string;
  titleEn: string;
  titleTa: string;
  meaningEn: string;
  meaningTa: string;
  whyRequiredEn: string;
  whyRequiredTa: string;
  howToFindEn: string;
  howToFindTa: string;
  documents: AssistedHelpDocument[];
  helpGuidanceEn: string;
  helpGuidanceTa: string;
  officialVerificationNoteEn?: string;
  officialVerificationNoteTa?: string;
}

export const assistedEligibilityMap: Record<string, AssistedEligibilityContent> = {
  small_marginal_farmer: {
    questionId: 'small_marginal_farmer',
    titleEn: 'Small / Marginal Farmer Category',
    titleTa: 'சிறு / குறு விவசாயி வகை',
    meaningEn:
      'In general Tamil Nadu farmer schemes, small and marginal farmers are landholders whose total agricultural land extent is within the scheme’s documented acre/hectare limit (commonly up to 5 acres for small farmers).',
    meaningTa:
      'பொதுவாக தமிழ்நாடு உழவர் நலத் திட்டங்களில், சிறு மற்றும் குறு விவசாயிகள் என்பது குறிப்பிட்ட ஏக்கர்/ஹெக்டேர் வரம்பிற்குள் (பொதுவாக 5 ஏக்கர் வரை) விவசாய நிலம் வைத்திருப்பவர்களைக் குறிக்கும்.',
    whyRequiredEn:
      'This scheme prioritizes financial and input assistance for smaller landholders based on documented land extent.',
    whyRequiredTa:
      'குறைந்த நிலம் வைத்திருக்கும் விவசாயிகளுக்கு நிதி மற்றும் இடுபொருள் உதவிகளை முன்னுரிமையுடன் வழங்க இந்த நிபந்தனை கேட்கப்படுகிறது.',
    howToFindEn:
      'Check the total land extent (in acres/hectares/cents) recorded on your Patta / Chitta revenue record, or ask the household member who holds the land title.',
    howToFindTa:
      'உங்கள் பட்டா / சிட்டா வருவாய்த் துறை ஆவணத்தில் உள்ள மொத்த நில அளவைச் (ஏக்கர்/ஹெக்டேர்/சென்ட்) சரிபார்க்கவும் அல்லது குடும்பத்தில் நில உரிமை உள்ளவரிடம் கேட்கவும்.',
    documents: [
      {
        nameEn: 'Patta / Chitta Extract',
        nameTa: 'பட்டா / சிட்டா நகல்',
        reasonEn: 'Shows the owner name and total agricultural land extent.',
        reasonTa: 'நில உரிமையாளர் பெயர் மற்றும் மொத்த விவசாய நில அளவைக் காட்டுகிறது.',
        requirementType: 'helpful',
        whereToGetEn: 'Village Administrative Officer (VAO) office or nearest e-Sevai centre.',
        whereToGetTa: 'கிராம நிர்வாக அலுவலர் (VAO) அலுவலகம் அல்லது அருகிலுள்ள இ-சேவை மையம்.',
      },
    ],
    helpGuidanceEn:
      'Visit your nearest e-Sevai centre or Village Administrative Officer (VAO) office to confirm your recorded land extent. Exact scheme thresholds should always be verified against the official department notice.',
    helpGuidanceTa:
      'பதிவு செய்யப்பட்ட நில அளவை உறுதிப்படுத்த அருகிலுள்ள இ-சேவை மையம் அல்லது VAO அலுவலகத்தை அணுகவும். திட்ட வரம்புகளை அதிகாரப்பூர்வ அறிவிப்பில் சரிபார்க்கவும்.',
  },
  active_farming: {
    questionId: 'active_farming',
    titleEn: 'Active Farming Occupation',
    titleTa: 'தற்போதைய விவசாயத் தொழில்',
    meaningEn:
      'This means you are currently engaged in farming activities yourself — owning agricultural land alone does not automatically prove active farming.',
    meaningTa:
      'நீங்கள் தற்போது நேரடியாக விவசாயத்தில் ஈடுபட்டிருக்கிறீர்கள் என்பதே இதன் பொருள். விவசாய நிலம் வைத்திருப்பது மட்டும் நேரடி விவசாயத்தை உறுதிப்படுத்தாது.',
    whyRequiredEn:
      'The scheme is intended to support citizens whose active livelihood involves agricultural cultivation.',
    whyRequiredTa:
      'நேரடியாக விவசாயப் பணிகளில் ஈடுபடும் குடிமக்களுக்கு மட்டுமே இந்தத் திட்ட உதவி வழங்கப்படுகிறது.',
    howToFindEn:
      'Consider whether you actively cultivate crops during the current agricultural season. If you are unsure how the scheme defines active farming, verify with the local Agriculture Department office.',
    howToFindTa:
      'நடப்பு விவசாயப் பருவத்தில் நீங்கள் நேரடியாகப் பயிரிடுகிறீர்களா என்பதைக் கருத்தில் கொள்ளவும். சந்தேகம் இருந்தால் உள்ளூர் வேளாண்மைத் துறை அலுவலகத்தை அணுகவும்.',
    documents: [
      {
        nameEn: 'Adangal (Crop Cultivation Record)',
        nameTa: 'அடங்கல் (பயிர் சாகுபடி பதிவு)',
        reasonEn: 'May show active crop cultivation details on agricultural land.',
        reasonTa: 'விவசாய நிலத்தில் சாகுபடி செய்யப்படும் பயிர் விவரங்களைக் காட்டக்கூடும்.',
        requirementType: 'helpful',
        whereToGetEn: 'Village Administrative Officer (VAO) office.',
        whereToGetTa: 'கிராம நிர்வாக அலுவலர் (VAO) அலுவலகம்.',
      },
    ],
    helpGuidanceEn:
      'Contact your local Block Agriculture Office or e-Sevai centre for official clarification on active farming eligibility.',
    helpGuidanceTa:
      'நேரடி விவசாயத் தகுதி குறித்த அதிகாரப்பூர்வ விளக்கத்திற்கு உங்கள் வட்டார வேளாண்மை அலுவலகம் அல்லது இ-சேவை மையத்தை அணுகவும்.',
  },
  tn_resident: {
    questionId: 'tn_resident',
    titleEn: 'Resident of Tamil Nadu',
    titleTa: 'தமிழ்நாடு குடியிருப்பாளர்',
    meaningEn:
      'Your permanent or current qualifying household residence must be inside the state of Tamil Nadu. Urimai Aram never guesses your residence from browser language or location.',
    meaningTa:
      'உங்கள் நிரந்தர அல்லது தகுதியான குடும்ப முகவரி தமிழ்நாட்டிற்குள் இருக்க வேண்டும். உரிமையறம் உங்கள் மொழி அல்லது இருப்பிடத்திலிருந்து இதை ஊகிக்காது.',
    whyRequiredEn:
      'State-level welfare schemes funded by the Government of Tamil Nadu apply to eligible residents of the state.',
    whyRequiredTa:
      'தமிழ்நாடு அரசால் வழங்கப்படும் மாநில நலத்திட்டங்கள் தமிழ்நாட்டில் வசிக்கும் தகுதியான குடிமக்களுக்கு மட்டுமே பொருந்தும்.',
    howToFindEn:
      'Check the state and address listed on your Smart Family Ration Card, Voter ID, or Aadhaar card.',
    howToFindTa:
      'உங்கள் ஸ்மார்ட் குடும்ப அட்டை, வாக்காளர் அட்டை அல்லது ஆதார் அட்டையில் உள்ள மாநிலம் மற்றும் முகவரியைச் சரிபார்க்கவும்.',
    documents: [
      {
        nameEn: 'Smart Family Ration Card / Address Proof',
        nameTa: 'ஸ்மார்ட் குடும்ப அட்டை / முகவரி சான்று',
        reasonEn: 'Shows your household address and state.',
        reasonTa: 'உங்கள் குடும்ப முகவரி மற்றும் மாநிலத்தைக் காட்டுகிறது.',
        requirementType: 'helpful',
        whereToGetEn: 'TNPDS / nearest e-Sevai centre.',
        whereToGetTa: 'TNPDS / அருகிலுள்ள இ-சேவை மையம்.',
      },
    ],
    helpGuidanceEn:
      'If your address proof is from another state or recently updated, verify your current residency eligibility at your local Taluk Office or e-Sevai centre.',
    helpGuidanceTa:
      'உங்கள் முகவரிச் சான்று வேறு மாநிலத்ததாக இருந்தால் அல்லது சமீபத்தில் மாற்றப்பட்டிருந்தால், உள்ளூர் வட்டாட்சியர் அலுவலகம் அல்லது இ-சேவை மையத்தில் சரிபார்க்கவும்.',
  },
  patta_chitta: {
    questionId: 'patta_chitta',
    titleEn: 'Patta / Chitta Revenue Records',
    titleTa: 'பட்டா / சிட்டா வருவாய்த் துறை ஆவணங்கள்',
    meaningEn:
      'Patta is the revenue record establishing land ownership, and Chitta records land classification and extent. Declaring you have them, uploading a scan, OCR checks, and official government verification are separate stages.',
    meaningTa:
      'பட்டா என்பது நில உரிமையைக் காட்டும் வருவாய்த் துறை ஆவணம்; சிட்டா என்பது நிலத்தின் வகை மற்றும் அளவைக் காட்டும் ஆவணம். சுய அறிவிப்பு, ஆவணப் பதிவேற்றம், OCR சரிபார்ப்பு மற்றும் அரசு சரிபார்ப்பு ஆகியவை தனித்தனி நிலைகள்.',
    whyRequiredEn:
      'Relevant revenue records help support land-based scheme eligibility. OCR checks in this app do NOT prove document authenticity.',
    whyRequiredTa:
      'நிலம் சார்ந்த திட்டத் தகுதியை உறுதிப்படுத்த இந்த ஆவணங்கள் உதவுகின்றன. இந்தச் செயலியின் OCR சரிபார்ப்பு ஆவணத்தின் உண்மைத்தன்மையை நிரூபிக்காது.',
    howToFindEn:
      'Look in your family’s land documents folder, or ask the household member listed as the landowner. You can also obtain certified extracts through authorized revenue services.',
    howToFindTa:
      'உங்கள் குடும்பத்தின் நில ஆவணங்களில் தேடவும் அல்லது நில உரிமையாளராக உள்ள குடும்ப உறுப்பினரிடம் கேட்கவும். அதிகாரப்பூர்வ வருவாய்த் துறை சேவைகள் வழியாகவும் பெறலாம்.',
    documents: [
      {
        nameEn: 'Patta / Chitta',
        nameTa: 'பட்டா / சிட்டா',
        reasonEn: 'Primary revenue record showing land title and extent.',
        reasonTa: 'நில உரிமை மற்றும் அளவைக் காட்டும் முதன்மை ஆவணம்.',
        requirementType: 'required',
        whereToGetEn: 'Nearest e-Sevai centre or Taluk Revenue Office.',
        whereToGetTa: 'அருகிலுள்ள இ-சேவை மையம் அல்லது வட்டாட்சியர் அலுவலகம்.',
      },
    ],
    helpGuidanceEn:
      'Visit your nearest e-Sevai centre or Village Administrative Officer (VAO) with your survey number to locate or request Patta / Chitta records.',
    helpGuidanceTa:
      'உங்கள் சர்வே எண்ணுடன் அருகிலுள்ள இ-சேவை மையம் அல்லது VAO அலுவலகத்தை அணுகி பட்டா / சிட்டா ஆவணங்களைப் பெறலாம்.',
  },
  has_ration_card: {
    questionId: 'has_ration_card',
    titleEn: 'Tamil Nadu Smart Family Ration Card',
    titleTa: 'தமிழ்நாடு ஸ்மார்ட் குடும்ப அட்டை',
    meaningEn:
      'A Smart Family Card issued under the Tamil Nadu Public Distribution System listing your household members.',
    meaningTa:
      'உங்கள் குடும்ப உறுப்பினர்களின் பெயர்கள் இடம்பெற்றுள்ள தமிழ்நாடு பொது விநியோகத் திட்டத்தின் ஸ்மார்ட் குடும்ப அட்டை.',
    whyRequiredEn:
      'Many Tamil Nadu schemes use the Smart Family Ration Card to identify household membership and category.',
    whyRequiredTa:
      'பல தமிழ்நாடு நலத்திட்டங்கள் குடும்ப உறுப்பினர்கள் மற்றும் வகையை அடையாளம் காண ஸ்மார்ட் குடும்ப அட்டையைப் பயன்படுத்துகின்றன.',
    howToFindEn:
      'Check with the head of your household for the physical Smart Card or card number.',
    howToFindTa:
      'உங்கள் குடும்பத் தலைவரிடம் ஸ்மார்ட் அட்டை அல்லது அதன் எண்ணைக் கேட்டுத் தெரிந்துகொள்ளவும்.',
    documents: [
      {
        nameEn: 'Smart Family Ration Card',
        nameTa: 'ஸ்மார்ட் குடும்ப அட்டை',
        reasonEn: 'Identifies household members for scheme evaluation.',
        reasonTa: 'திட்ட மதிப்பீட்டிற்கான குடும்ப உறுப்பினர்களை அடையாளம் காட்டுகிறது.',
        requirementType: 'required',
        whereToGetEn: 'Nearest Taluk Supply Office or e-Sevai centre.',
        whereToGetTa: 'அருகிலுள்ள வட்ட வழங்கல் அலுவலகம் அல்லது இ-சேவை மையம்.',
      },
    ],
    helpGuidanceEn:
      'If you do not have a Smart Family Card or are unsure of its status, check with your local Fair Price Shop or e-Sevai centre.',
    helpGuidanceTa:
      'உங்களிடம் ஸ்மார்ட் குடும்ப அட்டை இல்லையென்றால் அல்லது அதன் நிலை தெரியவில்லை என்றால், உள்ளூர் நியாய விலைக் கடை அல்லது இ-சேவை மையத்தில் விசாரிக்கவும்.',
  },
};

export function getAssistedEligibilityContent(
  questionId: string,
  fallbackTitleEn: string,
  fallbackTitleTa: string
): AssistedEligibilityContent {
  if (assistedEligibilityMap[questionId]) {
    return assistedEligibilityMap[questionId];
  }
  return {
    questionId,
    titleEn: fallbackTitleEn,
    titleTa: fallbackTitleTa,
    meaningEn:
      'This condition depends on specific official rules of the selected scheme. We need your confirmation to evaluate it.',
    meaningTa:
      'இந்த நிபந்தனை தேர்ந்தெடுக்கப்பட்ட திட்டத்தின் அதிகாரப்பூர்வ விதிகளைப் பொறுத்தது. இதை மதிப்பிட உங்கள் உறுதிப்படுத்தல் தேவை.',
    whyRequiredEn:
      'The scheme uses this condition to determine who qualifies under its published guidelines.',
    whyRequiredTa:
      'வெளியிடப்பட்ட வழிகாட்டுதல்களின்படி தகுதியானவர்களைத் தீர்மானிக்க இந்த நிபந்தனை பயன்படுத்தப்படுகிறது.',
    howToFindEn:
      'Review the official scheme guidelines or check your relevant household/personal certificates. Official process details need verification.',
    howToFindTa:
      'அதிகாரப்பூர்வ திட்ட வழிகாட்டல்களையோ அல்லது உங்கள் தொடர்புடைய சான்றிதழ்களையோ சரிபார்க்கவும்.',
    documents: [],
    helpGuidanceEn:
      'For verified clarification on this criterion, consult the administering department office or an authorized e-Sevai centre.',
    helpGuidanceTa:
      'இந்த நிபந்தனை குறித்த அதிகாரப்பூர்வ விளக்கத்திற்குச் சம்பந்தப்பட்ட துறை அலுவலகம் அல்லது இ-சேவை மையத்தை அணுகவும்.',
  };
}
