import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Eye,
  FileCheck,
  FileText,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ALLOWED_DOC_TYPES,
  DOCUMENT_PROCESSING_STAGES,
  DocumentCheckStatus,
  getMockExtractionSummary,
  getSchemeDocuments,
  MAX_DOC_SIZE_BYTES,
  MAX_DOC_SIZE_MB,
  SchemeDocumentRequirement,
  UploadedDocumentState,
} from '../../data/applicationGuidanceData';
import { schemesData } from '../../data/schemes';
import { CitizenProfileData, HouseholdMember, HouseholdProfile, Language } from '../../types';
import { DashboardHeader } from '../Dashboard/DashboardHeader';
import { apiConfig } from '../../services/api/config';
import { clearAuthToken, ensureBackendAuth, getAuthToken, getDocumentReadiness, listMyDocuments, uploadDocument } from '../../services/api/backendApi';

interface EvidenceAssistancePageProps {
  currentLang: Language;
  schemeId?: string;
  householdProfile?: HouseholdProfile;
  householdMembers?: HouseholdMember[];
  citizenProfile?: CitizenProfileData;
  onNavigateBack: () => void;
  onNavigateHome: () => void;
  onOpenLanguage: () => void;
  onContinueToGuidance?: (schemeId: string, summary: { mandatory: number; completed: number }) => void;
}

export const EvidenceAssistancePage: React.FC<EvidenceAssistancePageProps> = ({
  currentLang,
  schemeId = 'cmchis',
  citizenProfile,
  onNavigateBack,
  onNavigateHome,
  onOpenLanguage,
  onContinueToGuidance,
}) => {
  const isTamil = currentLang === 'ta';
  const scheme = schemesData.find((s) => s.schemeId === schemeId);
  const requirements: SchemeDocumentRequirement[] = useMemo(
    () => getSchemeDocuments(schemeId),
    [schemeId]
  );

  const [docStates, setDocStates] = useState<Record<string, UploadedDocumentState>>({});
  const [backendReadiness, setBackendReadiness] = useState<Record<string, unknown> | null>(null);

  const refreshReadiness = () => {
    if (!apiConfig.baseUrl || !getAuthToken()) return;
    getDocumentReadiness(schemeId)
      .then((res) => setBackendReadiness(res))
      .catch(() => setBackendReadiness(null));
  };

  useEffect(() => {
    let cancelled = false;
    if (apiConfig.baseUrl && getAuthToken()) {
      getDocumentReadiness(schemeId)
        .then((res) => {
          if (!cancelled) setBackendReadiness(res);
        })
        .catch(() => {
          if (!cancelled) setBackendReadiness(null);
        });
      listMyDocuments()
        .then((docs) => {
          if (cancelled || !Array.isArray(docs)) return;
          const verifiedDocs = docs.filter((d) => d.processing_status === 'verified');
          if (!verifiedDocs.length) return;
          setDocStates((prev) => {
            const next = { ...prev };
            for (const req of requirements) {
              if (next[req.id]) continue;
              const reqTitle = req.titleEn.toLowerCase();
              const match = verifiedDocs.find((d) => {
                const det = String((d.validation_results_json as Record<string, unknown>)?.detected_doc_type || d.doc_type || '').toLowerCase();
                if (!det || det === 'other') return false;
                if (det === 'aadhaar' && (reqTitle.includes('aadhaar') || reqTitle.includes('aadhar'))) return true;
                if (det === 'ration_card' && (reqTitle.includes('ration') || reqTitle.includes('family card'))) return true;
                if (det === 'pan_card' && reqTitle.includes('pan')) return true;
                if (det === 'income_certificate' && reqTitle.includes('income')) return true;
                if (det === 'community_certificate' && (reqTitle.includes('community') || reqTitle.includes('caste'))) return true;
                if (det === 'driving_license' && reqTitle.includes('driving')) return true;
                if (det === 'land_patta' && (reqTitle.includes('patta') || reqTitle.includes('chitta') || reqTitle.includes('land'))) return true;
                if (det === 'bank_passbook' && (reqTitle.includes('bank') || reqTitle.includes('passbook'))) return true;
                return reqTitle.includes(det.replace('_', ' '));
              });
              if (match) {
                next[req.id] = {
                  fileName: String(match.filename || req.titleEn),
                  fileSizeBytes: Number(match.file_size || 0),
                  mimeType: String(match.mime_type || 'application/pdf'),
                  status: 'checks_completed',
                  currentStage: DOCUMENT_PROCESSING_STAGES.length,
                  extractedSummaryEn: 'Verified from your universal document vault.',
                  extractedSummaryTa: 'உங்கள் ஆவணப் பெட்டகத்திலிருந்து சரிபார்க்கப்பட்டது.',
                };
              }
            }
            return next;
          });
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [schemeId]);
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});
  const [activeDetailDoc, setActiveDetailDoc] = useState<SchemeDocumentRequirement | null>(null);
  const [completionDismissed, setCompletionDismissed] = useState(false);
  const timersRef = useRef<number[]>([]);
  const lastFilesRef = useRef<Record<string, File>>({});
  const [cameraDoc, setCameraDoc] = useState<SchemeDocumentRequirement | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!cameraDoc) {
      stopCameraStream();
      return;
    }
    let cancelled = false;
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        isTamil
          ? 'இந்த உலாவியில் நேரடி கேமரா ஆதரவு இல்லை.'
          : 'Live camera is not supported in this browser.'
      );
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .catch(() => navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }))
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError(
            isTamil
              ? 'கேமரா அனுமதி மறுக்கப்பட்டது அல்லது கேமரா கிடைக்கவில்லை.'
              : 'Camera permission denied or no camera available.'
          );
        }
      });
    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [cameraDoc, isTamil]);

  const handleCapturePhoto = () => {
    if (!cameraDoc || !videoRef.current) return;
    const video = videoRef.current;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const capturedFile = new File([blob], `camera_${Date.now()}.jpg`, { type: 'image/jpeg' });
        const target = cameraDoc;
        setCameraDoc(null);
        stopCameraStream();
        handleFileSelect(target, capturedFile);
      },
      'image/jpeg',
      0.92
    );
  };

  // Cleanup object URLs & timers on unmount
  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      Object.values(docStates).forEach((st) => {
        if (st.previewUrl) URL.revokeObjectURL(st.previewUrl);
      });
    };
  }, []);

  // Reset per-scheme document states if scheme changes
  useEffect(() => {
    setDocStates({});
    setUploadErrors({});
    setActiveDetailDoc(null);
    setCompletionDismissed(false);
  }, [schemeId]);

  const runSimulatedProcessing = (doc: SchemeDocumentRequirement, file: File, previewUrl?: string) => {
    // Stage 1: Uploaded
    setDocStates((prev) => ({
      ...prev,
      [doc.id]: {
        fileName: file.name,
        fileSizeBytes: file.size,
        mimeType: file.type,
        previewUrl,
        status: 'processing',
        currentStage: 1,
      },
    }));

    const stageDelays = [250, 500, 800, 1100, 1400, 1700, 2000];
    stageDelays.forEach((delay, idx) => {
      const stageNum = idx + 1;
      const timerId = window.setTimeout(() => {
        setDocStates((prev) => {
          const existing = prev[doc.id];
          if (!existing) return prev;

          if (stageNum < 7) {
            return {
              ...prev,
              [doc.id]: {
                ...existing,
                status: 'processing',
                currentStage: stageNum,
              },
            };
          }

          const extraction = getMockExtractionSummary(
            doc.titleEn,
            doc.titleTa,
            citizenProfile?.fullName
          );
          return {
            ...prev,
            [doc.id]: {
              ...existing,
              status: 'checks_completed',
              currentStage: 7,
              extractedSummaryEn: extraction.summaryEn,
              extractedSummaryTa: extraction.summaryTa,
              issueEn: undefined,
              issueTa: undefined,
              correctionEn: undefined,
              correctionTa: undefined,
            },
          };
        });
      }, delay);
      timersRef.current.push(timerId);
    });
  };

  const handleFileSelect = (doc: SchemeDocumentRequirement, file: File | null) => {
    if (!file) return;
    setUploadErrors((prev) => {
      const next = { ...prev };
      delete next[doc.id];
      return next;
    });

    if (!ALLOWED_DOC_TYPES.includes(file.type)) {
      setUploadErrors((prev) => ({
        ...prev,
        [doc.id]: isTamil
          ? 'PDF, JPG, PNG அல்லது WEBP கோப்புகளை மட்டுமே பதிவேற்றவும்.'
          : 'Only PDF, JPG, PNG, or WEBP files are allowed.',
      }));
      return;
    }

    if (file.size > MAX_DOC_SIZE_BYTES) {
      setUploadErrors((prev) => ({
        ...prev,
        [doc.id]: isTamil
          ? `கோப்பின் அளவு ${MAX_DOC_SIZE_MB} MB-க்குள் இருக்க வேண்டும்.`
          : `File size must be under ${MAX_DOC_SIZE_MB} MB.`,
      }));
      return;
    }

    // Revoke previous preview URL if replacing
    const prevUrl = docStates[doc.id]?.previewUrl;
    if (prevUrl) URL.revokeObjectURL(prevUrl);

    const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
    lastFilesRef.current[doc.id] = file;
    if (apiConfig.baseUrl) {
      setDocStates((prev) => ({
        ...prev,
        [doc.id]: {
          fileName: file.name,
          fileSizeBytes: file.size,
          mimeType: file.type,
          previewUrl,
          status: 'processing',
          currentStage: 1,
        },
      }));
      (async () => {
        setDocStates((prev) => ({
          ...prev,
          [doc.id]: { ...prev[doc.id], currentStage: 2 },
        }));
        const tok =
          getAuthToken() ||
          (await Promise.race([
            ensureBackendAuth(citizenProfile?.phoneNumber, citizenProfile?.fullName),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
          ]));
        if (!tok) {
          throw new Error(
            isTamil
              ? 'பின்தள சேவையகம் (port 8000) பதிலளிக்கவில்லை.'
              : 'Backend not reachable at http://127.0.0.1:8000. Please ensure uvicorn is running.'
          );
        }
        setDocStates((prev) => ({
          ...prev,
          [doc.id]: { ...prev[doc.id], currentStage: 3 },
        }));
        try {
          return await uploadDocument(file, doc.titleEn || doc.id, schemeId);
        } catch (err) {
          if (err instanceof Error && err.message.includes('401')) {
            clearAuthToken();
            const freshTok = await ensureBackendAuth(citizenProfile?.phoneNumber, citizenProfile?.fullName);
            if (freshTok) {
              return await uploadDocument(file, doc.titleEn || doc.id, schemeId);
            }
          }
          throw err;
        }
      })()
        .then((res) => {
          const procStatus = String(res.processing_status || 'needs_review');
          const validation = (res.validation_results_json as Record<string, unknown>) || {};
          const fields = (res.extracted_fields_json as Record<string, unknown>) || {};
          const mappedStatus: DocumentCheckStatus =
            procStatus === 'verified'
              ? 'checks_completed'
              : procStatus === 'wrong_type' || procStatus === 'expired' || procStatus === 'rejected'
                ? 'processing_failed'
                : 'needs_attention';
          const msg = isTamil
            ? String(validation.citizen_message_ta || validation.citizen_message_en || '')
            : String(validation.citizen_message_en || '');
          const rejectedPrefix =
            mappedStatus === 'processing_failed'
              ? isTamil
                ? 'நிராகரிக்கப்பட்டது: '
                : 'Rejected: '
              : '';
          const cleanSummary =
            msg ||
            (isTamil
              ? `${doc.titleTa} சரிபார்க்கப்பட்டது.`
              : `${doc.titleEn} verified.`);
          setDocStates((prev) => ({
            ...prev,
            [doc.id]: {
              fileName: file.name,
              fileSizeBytes: file.size,
              mimeType: file.type,
              previewUrl,
              status: mappedStatus,
              currentStage: DOCUMENT_PROCESSING_STAGES.length,
              extractedSummaryEn: cleanSummary,
              extractedSummaryTa: cleanSummary,
              issueEn:
                mappedStatus !== 'checks_completed'
                  ? `${rejectedPrefix}${String(validation.citizen_message_en || `Status: ${procStatus}`)}`
                  : undefined,
              issueTa:
                mappedStatus !== 'checks_completed'
                  ? `${rejectedPrefix}${String(validation.citizen_message_ta || validation.citizen_message_en || `Status: ${procStatus}`)}`
                  : undefined,
            },
          }));
          refreshReadiness();
        })
        .catch((err: unknown) => {
          const errMsg = err instanceof Error ? err.message : 'Upload failed';
          setUploadErrors((prev) => ({
            ...prev,
            [doc.id]: isTamil ? `பதிவேற்றம் தோல்வியடைந்தது: ${errMsg}` : `Upload failed: ${errMsg}`,
          }));
          setDocStates((prev) => ({
            ...prev,
            [doc.id]: {
              fileName: file.name,
              fileSizeBytes: file.size,
              mimeType: file.type,
              previewUrl,
              status: 'processing_failed',
              currentStage: 1,
              issueNote: errMsg,
            },
          }));
        });
      return;
    }
    runSimulatedProcessing(doc, file, previewUrl);
  };

  const handleRemoveDocument = (docId: string) => {
    setDocStates((prev) => {
      const next = { ...prev };
      if (next[docId]?.previewUrl) {
        URL.revokeObjectURL(next[docId].previewUrl!);
      }
      delete next[docId];
      return next;
    });
    setUploadErrors((prev) => {
      const next = { ...prev };
      delete next[docId];
      return next;
    });
    if (activeDetailDoc?.id === docId) setActiveDetailDoc(null);
  };

  const handleRetryDocument = (doc: SchemeDocumentRequirement) => {
    const savedFile = lastFilesRef.current[doc.id];
    if (apiConfig.baseUrl) {
      if (savedFile) {
        handleFileSelect(doc, savedFile);
      }
      return;
    }
    const existing = docStates[doc.id];
    if (!existing) return;
    const dummyBlob = new Blob([''], { type: existing.mimeType || 'application/pdf' });
    const dummyFile = new File([dummyBlob], existing.fileName, { type: existing.mimeType || 'application/pdf' });
    runSimulatedProcessing(doc, dummyFile, existing.previewUrl);
  };

  // Compute real-time progress metrics
  const mandatoryDocs = requirements.filter((r) => r.mandatory);
  const mandatoryCount = mandatoryDocs.length;
  const uploadedCount = requirements.filter((r) => docStates[r.id]).length;
  const completedCount = requirements.filter(
    (r) => docStates[r.id]?.status === 'checks_completed'
  ).length;
  const mandatoryCompletedCount = mandatoryDocs.filter(
    (r) => docStates[r.id]?.status === 'checks_completed'
  ).length;
  const attentionCount = requirements.filter(
    (r) =>
      docStates[r.id]?.status === 'needs_attention' ||
      docStates[r.id]?.status === 'processing_failed'
  ).length;
  const remainingMandatoryCount = Math.max(0, mandatoryCount - mandatoryCompletedCount);
  const isAllMandatoryReady = mandatoryCount > 0 && mandatoryCompletedCount === mandatoryCount;

  const progressPct = mandatoryCount > 0 ? Math.round((mandatoryCompletedCount / mandatoryCount) * 100) : 0;

  const renderStatusBadge = (status: DocumentCheckStatus) => {
    switch (status) {
      case 'checks_completed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8F3EB] text-[#155B4D] text-[11px] font-bold">
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            <span>{isTamil ? 'அங்கீகரிக்கப்பட்டது' : 'Approved'}</span>
          </span>
        );
      case 'processing':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8F0FE] text-[#1967D2] text-[11px] font-bold">
            <Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none shrink-0" />
            <span>{isTamil ? 'செயலாக்கப்படுகிறது' : 'Processing'}</span>
          </span>
        );
      case 'needs_attention':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF5D9] text-[#9A6200] text-[11px] font-bold">
            <AlertCircle className="w-3 h-3 shrink-0" />
            <span>{isTamil ? 'கவனம் தேவை' : 'Needs Attention'}</span>
          </span>
        );
      case 'processing_failed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[11px] font-bold">
            <ShieldAlert className="w-3 h-3 shrink-0" />
            <span>{isTamil ? 'நிராகரிக்கப்பட்டது' : 'Rejected'}</span>
          </span>
        );
      case 'uploaded':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8F0FE] text-[#1967D2] text-[11px] font-bold">
            <FileCheck className="w-3 h-3 shrink-0" />
            <span>{isTamil ? 'பதிவேற்றப்பட்டது' : 'Uploaded'}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F0EBE1] text-[#555B54] text-[11px] font-bold">
            <FileText className="w-3 h-3 shrink-0" />
            <span>{isTamil ? 'பதிவேற்றப்படவில்லை' : 'Not Uploaded'}</span>
          </span>
        );
    }
  };

  if (!scheme) {
    return (
      <div className="w-full min-h-screen bg-[#FBF7EF] text-[#20231F] flex flex-col">
        <DashboardHeader
          currentLang={currentLang}
          unreadCount={0}
          onOpenLanguage={onOpenLanguage}
          onOpenNotifications={() => {}}
          onNavigateHome={onNavigateHome}
        />
        <main className="px-5 pt-6 space-y-4">
          <button
            type="button"
            onClick={onNavigateBack}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#155B4D] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isTamil ? 'திரும்பு' : 'Back'}</span>
          </button>
          <div className="bg-white rounded-2xl border border-[#E5DFD4] p-5 text-center space-y-3">
            <CheckCircle2 className="w-8 h-8 text-[#155B4D] mx-auto" />
            <h1 className="text-lg font-bold text-[#155B4D]">
              {isTamil ? 'ஆவணப் பதிவேற்றம் தேவையில்லை' : 'No Document Upload Required'}
            </h1>
            <p className="text-xs text-[#555B54]">
              {isTamil
                ? 'இந்தத் திட்டத்திற்கு ஆவணப் பதிவேற்றம் தேவையில்லை. நேரடியாக விண்ணப்ப வழிகாட்டலுக்குச் செல்லலாம்.'
                : 'This scheme does not require document uploads here. You can proceed directly to application guidance.'}
            </p>
            {onContinueToGuidance && (
              <button
                type="button"
                onClick={() => onContinueToGuidance(schemeId, { mandatory: 0, completed: 0 })}
                className="w-full py-3 rounded-xl bg-[#155B4D] hover:bg-[#10483D] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>{isTamil ? 'விண்ணப்ப வழிகாட்டலுக்குச் செல்லவும்' : 'Continue to Application Guidance'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </main>

      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-[#FBF7EF] text-[#20231F] flex flex-col">
      <DashboardHeader
        currentLang={currentLang}
        unreadCount={0}
        onOpenLanguage={onOpenLanguage}
        onOpenNotifications={() => {}}
        onNavigateHome={onNavigateHome}
      />

      <main className="px-4 sm:px-5 pt-3 pb-10 space-y-4">
        <button
          type="button"
          onClick={onNavigateBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#155B4D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className={isTamil ? 'font-tamil' : ''}>
            {isTamil ? 'தகுதி விளக்கத்திற்குத் திரும்பு' : 'Back to Eligibility'}
          </span>
        </button>

        {/* Page Header */}
        <div>
          <h1 className={`text-xl font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'ஆவண மற்றும் ஆதார உதவி' : 'Evidence & Document Assistance'}
          </h1>
          <p className={`text-sm font-semibold text-[#20231F] mt-1 ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? scheme.officialNameTa || scheme.schemeNameTa : scheme.officialName || scheme.schemeName}
          </p>
          <p className={`text-xs text-[#555B54] mt-0.5 ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil
              ? 'அதிகாரப்பூர்வ இணையதளத்தில் விண்ணப்பிக்கும் முன் தேவையான ஆவணங்களைத் தயார் செய்யுங்கள்.'
              : 'Prepare and check the required supporting documents before visiting the official portal.'}
          </p>
        </div>

        {/* Overall Document Progress Card */}
        <section
          aria-label="Document readiness progress"
          className="bg-white rounded-2xl border border-[#E5DFD4] p-4 space-y-3 shadow-2xs"
        >
          <div className="flex items-center justify-between">
            <h2 className={`text-sm font-bold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil
                ? `தயாரான ஆவணங்கள்: ${mandatoryCompletedCount} / ${mandatoryCount}`
                : `Documents prepared: ${mandatoryCompletedCount} / ${mandatoryCount}`}
            </h2>
            <span className="text-xs font-bold text-[#155B4D]">{progressPct}%</span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full h-2 bg-[#E5DFD4] rounded-full overflow-hidden"
          >
            <div
              className="h-full bg-[#155B4D] transition-all duration-300 motion-reduce:transition-none"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-4 gap-2 text-center text-[10.5px]">
            <div className="bg-[#FBF7EF] rounded-lg p-2">
              <p className="font-bold text-[#20231F] text-sm">{mandatoryCount}</p>
              <p className="text-[#6B726A]">{isTamil ? 'கட்டாயம்' : 'Mandatory'}</p>
            </div>
            <div className="bg-[#FBF7EF] rounded-lg p-2">
              <p className="font-bold text-[#1967D2] text-sm">{uploadedCount}</p>
              <p className="text-[#6B726A]">{isTamil ? 'பதிவேற்றம்' : 'Uploaded'}</p>
            </div>
            <div className="bg-[#E8F3EB] rounded-lg p-2">
              <p className="font-bold text-[#155B4D] text-sm">{completedCount}</p>
              <p className="text-[#155B4D]">{isTamil ? 'தயார்' : 'Checked'}</p>
            </div>
            <div className="bg-[#FFF5D9] rounded-lg p-2">
              <p className="font-bold text-[#9A6200] text-sm">{attentionCount || remainingMandatoryCount}</p>
              <p className="text-[#9A6200]">
                {attentionCount > 0 ? (isTamil ? 'கவனம்' : 'Issues') : (isTamil ? 'மீதம்' : 'Remaining')}
              </p>
            </div>
          </div>

          <p className="text-[11px] text-[#6B726A]">
            {isTamil
              ? 'குறிப்பு: இது முன்னோட்ட ஆவணத் தயார்நிலை சரிபார்ப்பு மட்டுமே. அரசு அங்கீகாரம் அல்ல. கோப்புகள் உங்கள் உலாவியில் சேமிக்கப்படாது.'
              : 'Note: Demo readiness checks only — not government verification. Files stay local and are never stored in browser storage.'}
          </p>
        </section>

        {/* Compact summary card if user dismissed the full-screen overlay */}
        {isAllMandatoryReady && completionDismissed && (
          <section className="bg-[#E8F3EB] rounded-2xl border border-[#155B4D] p-4 flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 className="w-6 h-6 text-[#155B4D] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#155B4D]">
                  {isTamil ? 'ஆவணத் தயாரிப்பு நிறைவடைந்தது' : 'Document Preparation Complete'}
                </p>
                <p className="text-[11px] text-[#20231F]">
                  {mandatoryCompletedCount} / {mandatoryCount} {isTamil ? 'கட்டாய ஆவணங்கள்' : 'mandatory'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onContinueToGuidance?.(scheme.schemeId, {
                  mandatory: mandatoryCount,
                  completed: mandatoryCompletedCount,
                })
              }
              className="px-3 py-2 rounded-xl bg-[#155B4D] text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              {isTamil ? 'தொடரவும்' : 'Continue'}
            </button>
          </section>
        )}

        {/* Individual Document Cards */}
        <section className="space-y-3">
          {requirements.map((doc) => {
            const state = docStates[doc.id];
            const status: DocumentCheckStatus = state?.status || 'not_uploaded';
            const errorMsg = uploadErrors[doc.id];
            const stageInfo =
              state && state.currentStage >= 1 && state.currentStage <= DOCUMENT_PROCESSING_STAGES.length
                ? DOCUMENT_PROCESSING_STAGES[state.currentStage - 1]
                : null;

            return (
              <article
                key={doc.id}
                className="bg-white rounded-2xl border border-[#E5DFD4] p-4 space-y-2.5 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className={`text-sm font-bold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
                        {isTamil ? doc.titleTa : doc.titleEn}
                      </h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          doc.mandatory
                            ? 'bg-[#FCE8A2]/70 text-[#7A5200]'
                            : 'bg-[#F0EBE1] text-[#555B54]'
                        }`}
                      >
                        {doc.mandatory
                          ? isTamil
                            ? 'கட்டாயம்'
                            : 'Mandatory'
                          : isTamil
                          ? 'விருப்பத்தேர்வு'
                          : 'Optional'}
                      </span>
                    </div>
                    <p className={`text-xs text-[#555B54] mt-0.5 ${isTamil ? 'font-tamil' : ''}`}>
                      {isTamil ? doc.descTa : doc.descEn}
                    </p>
                    <p className="text-[11px] text-[#7A8078] mt-0.5">{doc.acceptedFormats}</p>
                  </div>
                  <div className="shrink-0">{renderStatusBadge(status)}</div>
                </div>

                {errorMsg && (
                  <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {errorMsg}
                  </p>
                )}

                {/* Uploaded File & Processing Status */}
                {state && (
                  <div className="bg-[#FBF7EF] rounded-xl border border-[#E5DFD4] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {state.previewUrl ? (
                          <img
                            src={state.previewUrl}
                            alt={doc.titleEn}
                            className="w-9 h-9 rounded-lg object-cover border border-[#E5DFD4] shrink-0"
                          />
                        ) : (
                          <FileText className="w-5 h-5 text-[#155B4D] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#20231F] truncate">{state.fileName}</p>
                          <p className="text-[10.5px] text-[#6B726A]">
                            {(state.fileSizeBytes / 1024).toFixed(0)} KB
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setActiveDetailDoc(doc)}
                          aria-label="View document details"
                          className="p-1.5 rounded-lg text-[#155B4D] hover:bg-[#E8F3EB] cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveDocument(doc.id)}
                          aria-label="Remove document"
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {status === 'processing' && stageInfo && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-[#1967D2]">
                          {stageInfo.id}/7: {isTamil ? stageInfo.labelTa : stageInfo.labelEn}
                        </p>
                        <div className="w-full h-1.5 bg-[#D2E3FC] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#1967D2] transition-all duration-200"
                            style={{ width: `${(stageInfo.id / 7) * 100}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {status === 'checks_completed' && (
                      <p className="text-[11px] text-[#155B4D] font-medium">
                        {isTamil ? state.extractedSummaryTa : state.extractedSummaryEn}
                      </p>
                    )}

                    {(status === 'needs_attention' || status === 'processing_failed') && (state.issueEn || state.issueTa) && (
                      <p
                        className={`text-[11px] font-medium rounded-lg px-2.5 py-1.5 ${
                          status === 'processing_failed'
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-[#FFF5D9] text-[#9A6200] border border-[#F5D66A]'
                        }`}
                      >
                        {isTamil ? (state.issueTa || state.issueEn) : (state.issueEn || state.issueTa)}
                      </p>
                    )}
                  </div>
                )}

                {/* Upload / Replace / Retry Controls */}
                <div className="flex items-center gap-2">
                  {doc.requiresUpload === false ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDocStates((prev) => ({
                          ...prev,
                          [doc.id]: {
                            docId: doc.id,
                            fileName: doc.titleEn,
                            fileSizeBytes: 0,
                            mimeType: 'text/plain',
                            status: 'checks_completed',
                            currentStage: DOCUMENT_PROCESSING_STAGES.length,
                            extractedSummary: isTamil ? 'உறுதிப்படுத்தப்பட்டது' : 'Confirmed ready',
                            extractedSummaryEn: 'Confirmed ready (no file upload required).',
                            extractedSummaryTa: 'உறுதிப்படுத்தப்பட்டது (கோப்பு பதிவேற்றம் தேவையில்லை).',
                            uploadedAt: new Date().toISOString(),
                          },
                        }));
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#155B4D] hover:bg-[#10483D] text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span className={isTamil ? 'font-tamil' : ''}>
                        {status === 'checks_completed'
                          ? isTamil
                            ? 'உறுதிப்படுத்தப்பட்டது'
                            : 'Confirmed'
                          : isTamil
                          ? 'தயார் என உறுதிப்படுத்து'
                          : 'Confirm Reference Ready'}
                      </span>
                    </button>
                  ) : (
                  <>
                  <label className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#155B4D] hover:bg-[#10483D] text-white text-xs font-bold cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span className={isTamil ? 'font-tamil' : ''}>
                      {state
                        ? isTamil
                          ? 'கோப்பை மாற்றவும்'
                          : 'Replace File'
                        : isTamil
                        ? 'ஆவணம் பதிவேற்றவும்'
                        : 'Upload Document'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        handleFileSelect(doc, file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setCameraDoc(doc)}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#E8F3EB] hover:bg-[#D7ECE0] text-[#155B4D] text-xs font-bold cursor-pointer transition-colors shrink-0"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span className={isTamil ? 'font-tamil' : ''}>
                      {isTamil ? 'கேமரா' : 'Take Photo'}
                    </span>
                  </button>
                  </>
                  )}

                  {state && status !== 'processing' && status !== 'checks_completed' && (
                    <button
                      type="button"
                      onClick={() => handleRetryDocument(doc)}
                      className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-white border border-[#E5DFD4] text-[#155B4D] text-xs font-bold cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{isTamil ? 'மீண்டும்' : 'Retry'}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      </main>

      {/* FULL-SCREEN DOCUMENT PREPARATION COMPLETION OVERLAY */}
      {isAllMandatoryReady && !completionDismissed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isTamil ? 'ஆவணத் தயாரிப்பு நிறைவடைந்தது' : 'Document Preparation Complete'}
          className="fixed inset-0 z-50 bg-[#FBF7EF] flex flex-col items-center justify-center px-6 py-8 text-center"
        >
          <div className="w-full max-w-[390px] space-y-6">
            <div className="w-24 h-24 rounded-full bg-[#155B4D] text-white flex items-center justify-center mx-auto shadow-[0_12px_32px_rgba(21,91,77,0.28)] ring-8 ring-[#E8F3EB]">
              <CheckCircle2 className="w-12 h-12 stroke-[2.2]" />
            </div>

            <div className="space-y-2.5">
              <span className="inline-block px-3 py-1 rounded-full bg-[#E8F3EB] text-[#155B4D] text-xs font-bold">
                {isTamil
                  ? `${mandatoryCompletedCount} / ${mandatoryCount} கட்டாய ஆவணங்கள் நிறைவு`
                  : `${mandatoryCompletedCount} of ${mandatoryCount} mandatory documents completed`}
              </span>

              <h2 className={`text-2xl font-bold text-[#155B4D] leading-tight ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil
                  ? 'உங்கள் ஆவணத் தயாரிப்பு நிறைவடைந்தது!'
                  : 'Your Document Preparation Is Complete!'}
              </h2>

              <p className={`text-sm text-[#4A524A] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil
                  ? 'இந்தத் திட்டத்திற்கான அனைத்து கட்டாய ஆவணங்களின் தயார்நிலை சரிபார்ப்புகளும் முடிந்துவிட்டன. இப்போது விண்ணப்ப வழிகாட்டலுக்குத் தொடரலாம்.'
                  : 'All mandatory documents have completed the required document-readiness checks. You can now continue to the application guidance for this scheme.'}
              </p>

              <p className={`text-[11px] text-[#6B726A] ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil
                  ? 'குறிப்பு: இது ஆவணத் தயார்நிலை நிறைவு மட்டுமே — அரசு தகுதிச் சரிபார்ப்பு அல்ல.'
                  : 'Note: Document preparation complete — separate from government eligibility verification.'}
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() =>
                  onContinueToGuidance?.(scheme.schemeId, {
                    mandatory: mandatoryCount,
                    completed: mandatoryCompletedCount,
                  })
                }
                className={`w-full py-4 rounded-xl bg-[#155B4D] hover:bg-[#10483D] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer ${
                  isTamil ? 'font-tamil' : ''
                }`}
              >
                <span>
                  {isTamil ? 'விண்ணப்ப வழிகாட்டலுக்குச் செல்லவும்' : 'Continue to Application Guidance'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setCompletionDismissed(true)}
                className={`w-full py-3 rounded-xl bg-white border border-[#E5DFD4] text-[#155B4D] font-bold text-xs cursor-pointer ${
                  isTamil ? 'font-tamil' : ''
                }`}
              >
                {isTamil ? 'பதிவேற்றிய ஆவணங்களைப் பார்க்கவும்' : 'Review Uploaded Documents'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Camera Capture Modal */}
      {cameraDoc && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-[400px] bg-[#FBF7EF] rounded-2xl border border-[#E5DFD4] p-4 space-y-3 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h2 className={`text-sm font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? cameraDoc.titleTa : cameraDoc.titleEn}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setCameraDoc(null);
                  stopCameraStream();
                }}
                aria-label="Close camera"
                className="p-1 rounded-full hover:bg-[#E5DFD4]/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {cameraError ? (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                {cameraError}
              </p>
            ) : (
              <div className="relative rounded-xl overflow-hidden bg-black aspect-[4/3]">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCameraDoc(null);
                  stopCameraStream();
                }}
                className="flex-1 py-2.5 rounded-xl bg-white border border-[#E5DFD4] text-[#555B54] text-xs font-bold cursor-pointer"
              >
                {isTamil ? 'ரத்து செய்' : 'Cancel'}
              </button>
              {!cameraError && (
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="flex-1 py-2.5 rounded-xl bg-[#155B4D] hover:bg-[#10483D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{isTamil ? 'படம் பிடித்து சரிபார்' : 'Capture & Verify'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Document Detail Modal */}
      {activeDetailDoc && docStates[activeDetailDoc.id] && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4"
        >
          <div className="w-full max-w-[400px] bg-[#FBF7EF] rounded-2xl border border-[#E5DFD4] p-5 space-y-3 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <h2 className={`text-base font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? activeDetailDoc.titleTa : activeDetailDoc.titleEn}
              </h2>
              <button
                type="button"
                onClick={() => setActiveDetailDoc(null)}
                aria-label="Close"
                className="p-1 rounded-full hover:bg-[#E5DFD4]/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {renderStatusBadge(docStates[activeDetailDoc.id].status)}

            {docStates[activeDetailDoc.id].previewUrl && (
              <img
                src={docStates[activeDetailDoc.id].previewUrl}
                alt={activeDetailDoc.titleEn}
                className="w-full max-h-48 object-contain rounded-xl bg-white border border-[#E5DFD4]"
              />
            )}

            <div className="bg-white rounded-xl border border-[#E5DFD4] p-3 text-xs space-y-1.5">
              <p>
                <strong>{isTamil ? 'கோப்புப் பெயர்:' : 'File Name:'}</strong>{' '}
                {docStates[activeDetailDoc.id].fileName}
              </p>
              <p className="text-[#555B54]">
                {isTamil
                  ? docStates[activeDetailDoc.id].extractedSummaryTa || 'செயலாக்கப்படுகிறது...'
                  : docStates[activeDetailDoc.id].extractedSummaryEn || 'Processing...'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setActiveDetailDoc(null)}
              className="w-full py-2.5 rounded-xl bg-[#155B4D] text-white font-bold text-xs cursor-pointer"
            >
              {isTamil ? 'மூடு' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
