import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Edit3,
  Home,
  LogOut,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { HouseholdMember, HouseholdProfile, Language } from '../../types';
import {
  addHouseholdMember,
  createHousehold,
  decideJoinRequest,
  deleteHousehold,
  deleteHouseholdMember,
  ensureBackendAuth,
  getHousehold,
  HouseholdInvitationItem,
  HouseholdJoinRequestItem,
  leaveHousehold,
  listHouseholdInvitations,
  listMyHouseholds,
  listMyJoinRequests,
  listPendingAdminJoinRequests,
  respondHouseholdInvitation,
  updateHousehold,
  updateHouseholdMember,
} from '../../services/api/backendApi';
import { apiConfig } from '../../services/api/config';
import { DashboardHeader } from '../Dashboard/DashboardHeader';
import { AddMemberModal } from './AddMemberModal';
import { CreateHouseholdFlow } from './CreateHouseholdFlow';
import { EditMemberModal } from './EditMemberModal';
import { JoinHouseholdFlow } from './JoinHouseholdFlow';
import { MemberAvatar } from './MemberAvatar';
import { UpdateHouseholdModal } from './UpdateHouseholdModal';

interface HouseholdManagementPageProps {
  currentLang: Language;
  citizenPhone?: string;
  isOnboarding?: boolean;
  householdMembers: HouseholdMember[];
  householdProfile: HouseholdProfile;
  onUpdateMembers: (members: HouseholdMember[]) => void;
  onUpdateProfile: (profile: HouseholdProfile) => void;
  onNavigateBack: () => void;
  onOpenLanguage: () => void;
  onNavigateHome: () => void;
  onNavigateToProfile?: () => void;
  onContinueToReview?: () => void;
  onContinueWithoutHousehold?: () => void;
}

export const HouseholdManagementPage: React.FC<HouseholdManagementPageProps> = ({
  currentLang,
  citizenPhone,
  isOnboarding = false,
  householdMembers,
  householdProfile,
  onUpdateMembers,
  onUpdateProfile,
  onNavigateBack,
  onOpenLanguage,
  onNavigateHome,
  onContinueToReview,
  onContinueWithoutHousehold,
}) => {
  const isTamil = currentLang === 'ta';
  const [viewMode, setViewMode] = useState<'main' | 'create' | 'join'>('main');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<HouseholdMember | null>(null);
  const [isHouseholdModalOpen, setIsHouseholdModalOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [backendInvitations, setBackendInvitations] = useState<HouseholdInvitationItem[]>([]);
  const [pendingJoinRequests, setPendingJoinRequests] = useState<HouseholdJoinRequestItem[]>([]);
  const [myJoinRequests, setMyJoinRequests] = useState<HouseholdJoinRequestItem[]>([]);
  const [decidingRequestId, setDecidingRequestId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [justApprovedBanner, setJustApprovedBanner] = useState(false);
  const [justApprovedName, setJustApprovedName] = useState('');
  const wasPendingRef = React.useRef(false);
  const pendingJoinTargetRef = React.useRef<{ householdId: string; householdName: string } | null>(null);
  const voluntarilyLeftIdsRef = React.useRef<Set<string>>(new Set());
  const acknowledgedRemovedIdsRef = React.useRef<Set<string>>(new Set());
  const [householdRemovalNotice, setHouseholdRemovalNotice] = useState<{
    type: 'deleted' | 'removed';
    householdName: string;
  } | null>(() => {
    try {
      const raw = localStorage.getItem('urimai_aram_household_notice');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [backendSyncError, setBackendSyncError] = useState<string | null>(null);

  const [savedHouseholds, setSavedHouseholds] = useState<
    { profile: HouseholdProfile; members: HouseholdMember[] }[]
  >(() => {
    try {
      const raw = localStorage.getItem('urimai_aram_cached_households');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return householdProfile.householdName || householdProfile.householdId
      ? [{ profile: householdProfile, members: householdMembers }]
      : [];
  });

  const persistHouseholdToList = (profile: HouseholdProfile, members: HouseholdMember[]) => {
    setSavedHouseholds((prev) => {
      const id = profile.householdId || 'HH-DEFAULT';
      return [...prev.filter((h) => (h.profile.householdId || 'HH-DEFAULT') !== id), { profile, members }];
    });
  };

  const hasHousehold =
    Boolean(householdProfile.householdName || householdProfile.headName) &&
    householdProfile.membershipStatus !== 'none';

  const latestMyJoinReq = myJoinRequests[0] || null;
  const activePendingReq = myJoinRequests.find((r) => r.status === 'pending') || null;
  const effectivePending =
    householdProfile.membershipStatus === 'pending' || Boolean(activePendingReq);
  const effectiveRejected =
    householdProfile.membershipStatus === 'rejected' ||
    (!hasHousehold && !effectivePending && latestMyJoinReq?.status === 'rejected');
  const isAdmin = householdProfile.role !== 'member';
  const [isDeleteHouseholdModalOpen, setIsDeleteHouseholdModalOpen] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [isDeletingHousehold, setIsDeletingHousehold] = useState(false);
  const [deleteHouseholdError, setDeleteHouseholdError] = useState<string | null>(null);

  const expectedHouseholdName = (householdProfile.householdName || householdProfile.headName || '').trim();

  const handleConfirmDeleteOrLeaveHousehold = async () => {
    if (isAdmin && expectedHouseholdName && deleteConfirmInput.trim() !== expectedHouseholdName) {
      setDeleteHouseholdError(
        isTamil
          ? 'குடும்பத்தின் பெயர் பொருந்தவில்லை. சரியாக உள்ளிடவும்.'
          : 'Household name does not match. Please enter it exactly.'
      );
      return;
    }

    setIsDeletingHousehold(true);
    setDeleteHouseholdError(null);
    const hid = householdProfile.householdId;
    if (hid) {
      voluntarilyLeftIdsRef.current.add(hid);
    }

    if (hid && apiConfig.baseUrl && isUuid(hid)) {
      try {
        await ensureBackendAuth(citizenPhone, householdProfile.headName);
        if (isAdmin) {
          await deleteHousehold(hid);
        } else {
          await leaveHousehold(hid);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : '';
        // Ignore 404 (already deleted on backend); surface other errors
        if (!message.toLowerCase().includes('not found')) {
          setDeleteHouseholdError(
            isTamil
              ? 'குடும்பத்தை நீக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
              : message || 'Could not delete household. Please try again.'
          );
          setIsDeletingHousehold(false);
          return;
        }
      }
    }

    const remaining = savedHouseholds.filter((h) => h.profile.householdId !== hid);
    setSavedHouseholds(remaining);
    try {
      localStorage.setItem('urimai_aram_cached_households', JSON.stringify(remaining));
      localStorage.removeItem('urimai_aram_active_household_id');
      if (remaining.length === 0) {
        localStorage.removeItem('urimai_aram_user_households');
      }
    } catch {
      // ignore
    }

    setIsDeletingHousehold(false);
    setIsDeleteHouseholdModalOpen(false);
    setDeleteConfirmInput('');
    setDeleteHouseholdError(null);

    if (remaining.length > 0) {
      onUpdateProfile(remaining[0].profile);
      onUpdateMembers(remaining[0].members);
    } else {
      onUpdateProfile({
        ...householdProfile,
        householdId: '',
        householdName: '',
        headName: '',
        membershipStatus: 'none',
      });
      onUpdateMembers([]);
    }
  };

  const handleSaveEditedMember = async (updated: HouseholdMember) => {
    setBackendSyncError(null);
    if (apiConfig.baseUrl && isUuid(householdProfile.householdId)) {
      try {
        await ensureBackendAuth(citizenPhone, householdProfile.headName);
        await updateHouseholdMember(householdProfile.householdId!, updated.id, {
          name: updated.name,
          name_ta: updated.nameTa,
          relation: updated.relation,
          age: updated.age,
          gender: updated.gender,
          phone: updated.phone,
          social_category: updated.socialCategory,
          individual_income: updated.individualIncome,
        });
        await syncHouseholdData();
        return;
      } catch (err) {
        setBackendSyncError(
          err instanceof Error ? err.message : 'Failed to update household member.'
        );
        return;
      }
    }
    onUpdateMembers(householdMembers.map((m) => (m.id === updated.id ? updated : m)));
  };

  const handleDeleteMember = async (memberId: string) => {
    setBackendSyncError(null);
    if (apiConfig.baseUrl && isUuid(householdProfile.householdId)) {
      try {
        await ensureBackendAuth(citizenPhone, householdProfile.headName);
        await deleteHouseholdMember(householdProfile.householdId!, memberId);
        setConfirmDeleteId(null);
        await syncHouseholdData();
        return;
      } catch (err) {
        setConfirmDeleteId(null);
        setBackendSyncError(
          err instanceof Error ? err.message : 'Failed to remove household member.'
        );
        return;
      }
    }
    onUpdateMembers(householdMembers.filter((m) => m.id !== memberId));
    setConfirmDeleteId(null);
  };

  const isUuid = (val?: string) =>
    Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));

  const mapBackendHousehold = (raw: Record<string, unknown>): { profile: HouseholdProfile; members: HouseholdMember[] } => {
    const rawMembers = Array.isArray(raw.members) ? (raw.members as Array<Record<string, unknown>>) : [];
    const mappedMembers: HouseholdMember[] = rawMembers.map((m) => ({
      id: String(m.id || ''),
      userId: m.user_id ? String(m.user_id) : undefined,
      name: String(m.name || ''),
      nameTa: String(m.name_ta || m.name || ''),
      relation: String(m.relation || 'Member'),
      relationTa: String(m.relation || 'Member'),
      age: Number(m.age ?? 18),
      gender: (m.gender as 'Male' | 'Female' | 'Other') || 'Other',
      genderTa: m.gender === 'Female' ? 'பெண்' : m.gender === 'Male' ? 'ஆண்' : 'மற்றவை',
      aadhaarLinked: m.invitation_status === 'accepted' || Boolean(m.user_id),
      socialCategory: m.social_category ? String(m.social_category) : undefined,
      phone: m.phone ? String(m.phone) : undefined,
      individualIncome: typeof m.individual_income === 'number' ? m.individual_income : undefined,
      status: m.status === 'pending' ? 'pending' : 'active',
      invitationStatus: (m.invitation_status as HouseholdMember['invitationStatus']) || 'none',
      avatarType: 'generic',
    }));

    return {
      profile: {
        householdId: String(raw.id || ''),
        householdName: String(raw.household_name || ''),
        headName: String(raw.head_name || ''),
        headNameTa: String(raw.head_name_ta || raw.head_name || ''),
        address: raw.address ? String(raw.address) : undefined,
        state: String(raw.state || 'Tamil Nadu'),
        district: String(raw.district || ''),
        districtTa: String(raw.district || ''),
        taluk: String(raw.taluk || ''),
        talukTa: String(raw.taluk || ''),
        rationCardNumber: '',
        hasRationCard: Boolean(raw.has_ration_card),
        rationCardCategory: (raw.ration_card_category as HouseholdProfile['rationCardCategory']) || undefined,
        annualIncome: Number(raw.annual_income ?? 0),
        housingType: raw.housing_type === 'own' ? 'own' : 'rented',
        areaType: raw.area_type === 'urban' ? 'urban' : 'rural',
        inviteCode: raw.invite_code ? String(raw.invite_code) : undefined,
        role: raw.is_admin === false ? 'member' : 'admin',
        membershipStatus: 'approved',
      },
      members: mappedMembers,
    };
  };

  const syncHouseholdData = async () => {
    if (!apiConfig.baseUrl) return;
    setIsRefreshing(true);
    try {
      await ensureBackendAuth(citizenPhone, householdProfile.headName);
      const hhList = await listMyHouseholds();
      setBackendSyncError(null);
      const [invs, adminReqs, myReqs] = await Promise.all([
        listHouseholdInvitations().catch(() => []),
        listPendingAdminJoinRequests().catch(() => []),
        listMyJoinRequests().catch(() => []),
      ]);
      setBackendInvitations(invs);
      setPendingJoinRequests(adminReqs);
      setMyJoinRequests(myReqs);

      const previousMemberHouseholds: Array<{ householdId: string; householdName: string }> = [];
      try {
        const storedKnown = localStorage.getItem('urimai_aram_known_households');
        if (storedKnown) {
          const parsed = JSON.parse(storedKnown);
          if (Array.isArray(parsed)) {
            for (const item of parsed) {
              if (item && item.role === 'member' && isUuid(item.householdId)) {
                previousMemberHouseholds.push({
                  householdId: item.householdId,
                  householdName: item.householdName || 'Household',
                });
              }
            }
          }
        }
      } catch {
        // ignore
      }
      for (const item of savedHouseholds) {
        if (
          item.profile.role === 'member' &&
          isUuid(item.profile.householdId) &&
          !previousMemberHouseholds.some((h) => h.householdId === item.profile.householdId)
        ) {
          previousMemberHouseholds.push({
            householdId: item.profile.householdId!,
            householdName: item.profile.householdName || item.profile.headName || 'Household',
          });
        }
      }
      if (
        householdProfile.role === 'member' &&
        isUuid(householdProfile.householdId) &&
        !previousMemberHouseholds.some((h) => h.householdId === householdProfile.householdId)
      ) {
        previousMemberHouseholds.push({
          householdId: householdProfile.householdId!,
          householdName: householdProfile.householdName || householdProfile.headName || 'Household',
        });
      }

      const returnedIds = new Set(hhList.map((h) => String(h.id || '')));
      const missingMemberHousehold = previousMemberHouseholds.find(
        (h) =>
          !returnedIds.has(h.householdId) &&
          !voluntarilyLeftIdsRef.current.has(h.householdId) &&
          !acknowledgedRemovedIdsRef.current.has(h.householdId)
      );
      if (missingMemberHousehold) {
        acknowledgedRemovedIdsRef.current.add(missingMemberHousehold.householdId);
        let noticeType: 'deleted' | 'removed' = 'removed';
        try {
          await getHousehold(missingMemberHousehold.householdId);
        } catch (checkErr) {
          const checkMsg = checkErr instanceof Error ? checkErr.message.toLowerCase() : '';
          if (checkMsg.includes('not found') || checkMsg.includes('404')) {
            noticeType = 'deleted';
          }
        }
        const notice = {
          type: noticeType,
          householdName: missingMemberHousehold.householdName,
        };
        setHouseholdRemovalNotice(notice);
        try {
          localStorage.setItem('urimai_aram_household_notice', JSON.stringify(notice));
        } catch {
          // ignore
        }
      }

      if (hhList.length > 0) {
        const mappedList = hhList.map((h) => mapBackendHousehold(h));
        setSavedHouseholds(mappedList);
        try {
          localStorage.setItem('urimai_aram_cached_households', JSON.stringify(mappedList));
          localStorage.setItem(
            'urimai_aram_known_households',
            JSON.stringify(
              mappedList.map((m) => ({
                householdId: m.profile.householdId,
                householdName: m.profile.householdName || m.profile.headName || 'Household',
                role: m.profile.role || 'admin',
              }))
            )
          );
        } catch {
          // ignore
        }

        // If user had a pending join request and that household is now in hhList, auto-switch & celebrate
        const pendingTargetId = pendingJoinTargetRef.current?.householdId;
        const newlyApproved = pendingTargetId
          ? mappedList.find((m) => m.profile.householdId === pendingTargetId)
          : null;
        if (newlyApproved) {
          pendingJoinTargetRef.current = null;
          try {
            localStorage.setItem('urimai_aram_active_household_id', newlyApproved.profile.householdId || '');
          } catch {
            // ignore
          }
          onUpdateProfile(newlyApproved.profile);
          onUpdateMembers(newlyApproved.members);
          setJustApprovedName(newlyApproved.profile.householdName || newlyApproved.profile.headName || '');
          setJustApprovedBanner(true);
          window.setTimeout(() => setJustApprovedBanner(false), 5000);
          return;
        }

        const preferredId =
          (() => {
            try {
              return localStorage.getItem('urimai_aram_active_household_id') || '';
            } catch {
              return '';
            }
          })() || householdProfile.householdId;
        const activeMatch =
          mappedList.find((m) => m.profile.householdId === preferredId) || mappedList[0];
        if (activeMatch) {
          onUpdateProfile(activeMatch.profile);
          onUpdateMembers(activeMatch.members);
        }
      } else {
        setSavedHouseholds([]);
        try {
          localStorage.removeItem('urimai_aram_cached_households');
          localStorage.removeItem('urimai_aram_active_household_id');
          localStorage.removeItem('urimai_aram_user_households');
          localStorage.removeItem('urimai_aram_known_households');
        } catch {
          // ignore
        }
        if (myReqs.length > 0) {
          const latest = myReqs[0];
          if (latest.status === 'pending' || latest.status === 'rejected') {
            onUpdateProfile({
              ...householdProfile,
              householdId: latest.household_id,
              householdName: latest.household_name || householdProfile.householdName,
              district: latest.district || householdProfile.district,
              districtTa: latest.district || householdProfile.districtTa,
              role: 'member',
              membershipStatus: latest.status,
            });
          } else if (householdProfile.membershipStatus !== 'none') {
            onUpdateProfile({
              ...householdProfile,
              householdId: '',
              householdName: '',
              headName: '',
              inviteCode: undefined,
              membershipStatus: 'none',
            });
            onUpdateMembers([]);
          }
        } else if (householdProfile.membershipStatus !== 'none') {
          onUpdateProfile({
            ...householdProfile,
            householdId: '',
            householdName: '',
            headName: '',
            inviteCode: undefined,
            membershipStatus: 'none',
          });
          onUpdateMembers([]);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/unauthor|credential|token|401|request could not be completed/i.test(msg)) {
        setBackendSyncError(
          isTamil
            ? 'உங்கள் அமர்வு காலாவதியானது அல்லது உள்நுழையவில்லை. தயவுசெய்து வெளியேறி மீண்டும் உள்நுழையவும்.'
            : 'Your session expired or is not authenticated. Please log out and log in again.'
        );
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (effectivePending) {
      wasPendingRef.current = true;
    } else if (wasPendingRef.current && hasHousehold && !effectiveRejected) {
      wasPendingRef.current = false;
      setJustApprovedBanner(true);
      const t = window.setTimeout(() => setJustApprovedBanner(false), 4500);
      return () => window.clearTimeout(t);
    }
  }, [effectivePending, hasHousehold, effectiveRejected]);

  useEffect(() => {
    if (!apiConfig.baseUrl) return;
    void syncHouseholdData();
    const timer = window.setInterval(() => {
      void syncHouseholdData();
    }, 4000);
    return () => {
      window.clearInterval(timer);
    };
  }, [citizenPhone]);

  const handleAddNewMember = async (newMember: HouseholdMember) => {
    setBackendSyncError(null);
    if (apiConfig.baseUrl && isUuid(householdProfile.householdId)) {
      try {
        await ensureBackendAuth(citizenPhone, householdProfile.headName);
        const created = await addHouseholdMember(householdProfile.householdId!, {
          name: newMember.name,
          name_ta: newMember.nameTa,
          relation: newMember.relation,
          age: newMember.age,
          gender: newMember.gender,
          phone: newMember.phone,
          aadhaar_last4: newMember.aadhaarLast4,
          social_category: newMember.socialCategory,
          individual_income: newMember.individualIncome,
        });
        const syncedMember: HouseholdMember = {
          ...newMember,
          id: String(created.id || newMember.id),
          invitationStatus:
            (created.invitation_status as HouseholdMember['invitationStatus']) ||
            newMember.invitationStatus,
        };
        onUpdateMembers([...householdMembers, syncedMember]);
        return;
      } catch (err) {
        setBackendSyncError(
          err instanceof Error ? err.message : 'Failed to sync member with backend.'
        );
      }
    }
    onUpdateMembers([...householdMembers, newMember]);
  };

  const handleRespondInvitation = async (memberId: string, decision: 'accept' | 'decline') => {
    setBackendSyncError(null);
    try {
      await ensureBackendAuth(citizenPhone, householdProfile.headName);
      const res = await respondHouseholdInvitation(memberId, decision);
      setBackendInvitations((prev) => prev.filter((i) => i.member_id !== memberId));
      if (decision === 'accept' && res.household && typeof res.household === 'object') {
        const mapped = mapBackendHousehold(res.household as Record<string, unknown>);
        persistHouseholdToList(mapped.profile, mapped.members);
        onUpdateProfile(mapped.profile);
        onUpdateMembers(mapped.members);
      }
    } catch (err) {
      setBackendSyncError(
        err instanceof Error ? err.message : 'Unable to respond to invitation.'
      );
    }
  };

  const handleCopyInvite = () => {
    const code = householdProfile.inviteCode || '';
    if (code) {
      navigator.clipboard?.writeText(code).catch(() => {});
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleDecideJoinRequest = async (
    req: HouseholdJoinRequestItem,
    decision: 'approved' | 'rejected'
  ) => {
    if (decidingRequestId) return;
    setBackendSyncError(null);
    setDecidingRequestId(req.id);
    try {
      await ensureBackendAuth(citizenPhone, householdProfile.headName);
      await decideJoinRequest(req.household_id, req.id, decision);
      if (decision === 'approved') {
        try {
          const memberName = (req.requester_name || 'A member').trim();
          const hhName = (req.household_name || householdProfile.householdName || 'Household').trim();
          const raw = localStorage.getItem('urimai_aram_notifications');
          const existing = raw ? JSON.parse(raw) : [];
          const newNotif = {
            id: `hh-join-${req.id}-${Date.now()}`,
            titleEn: 'New Household Member',
            titleTa: 'புதிய குடும்ப உறுப்பினர்',
            bodyEn: `${memberName} joined ${hhName}.`,
            bodyTa: `${memberName} "${hhName}" குடும்பத்தில் இணைந்தார்.`,
            timeEn: 'Just now',
            timeTa: 'இப்போது',
            read: false,
            type: 'household',
          };
          localStorage.setItem(
            'urimai_aram_notifications',
            JSON.stringify([newNotif, ...(Array.isArray(existing) ? existing : [])])
          );
        } catch {
          // ignore storage errors
        }
      }
      setPendingJoinRequests((prev) => prev.filter((r) => r.id !== req.id));
      await syncHouseholdData();
    } catch (err) {
      setBackendSyncError(
        err instanceof Error ? err.message : 'Unable to process join request.'
      );
    } finally {
      setDecidingRequestId(null);
    }
  };

  const maskRationNumber = (num: string) => {
    if (!num) return isTamil ? 'வழங்கப்படவில்லை' : 'Not provided';
    if (num.length <= 4) return num;
    return `••••${num.slice(-4)}`;
  };

  if (viewMode === 'create') {
    return (
      <div className="w-full min-h-screen bg-[#FAF7EF] text-[#202820]">
        <DashboardHeader
          currentLang={currentLang}
          unreadCount={0}
          onOpenLanguage={onOpenLanguage}
          onOpenNotifications={() => {}}
          onNavigateHome={onNavigateHome}
        />
        <CreateHouseholdFlow
          currentLang={currentLang}
          onCancel={() => setViewMode('main')}
          onComplete={async (profile, members) => {
            setBackendSyncError(null);
            if (!apiConfig.baseUrl) {
              setBackendSyncError('Backend API is not configured. Cannot create household.');
              setViewMode('main');
              return;
            }
            try {
              await ensureBackendAuth(citizenPhone, profile.headName);
              const created = await createHousehold({
                household_name: profile.householdName || `${profile.headName}'s Household`,
                head_name: profile.headName,
                head_name_ta: profile.headNameTa || '',
                state: profile.state || 'Tamil Nadu',
                district: profile.district || '',
                taluk: profile.taluk || '',
                area_type: profile.areaType || 'rural',
                housing_type: profile.housingType === 'own' ? 'own' : 'rented',
                annual_income: Number(profile.annualIncome) || 0,
                has_ration_card: Boolean(profile.hasRationCard || profile.rationCardNumber),
                ration_card_category: profile.rationCardCategory || null,
              });
              const mapped = mapBackendHousehold(created);
              for (const mem of members) {
                if (mem.relation.toLowerCase().startsWith('head') || mem.id.startsWith('m-admin-')) continue;
                try {
                  await addHouseholdMember(mapped.profile.householdId!, {
                    name: mem.name,
                    name_ta: mem.nameTa,
                    relation: mem.relation,
                    age: Number(mem.age) || 18,
                    gender: mem.gender || 'Other',
                    phone: mem.phone,
                    aadhaar_last4: mem.aadhaarLast4,
                    social_category: mem.socialCategory,
                    individual_income: mem.individualIncome,
                  });
                } catch {
                  // ignore member add errors during initial create
                }
              }
              const refreshed = await listMyHouseholds().catch(() => [created]);
              const finalList = refreshed.map((h) => mapBackendHousehold(h));
              const finalMapped =
                finalList.find((m) => m.profile.householdId === mapped.profile.householdId) || mapped;
              setSavedHouseholds(finalList);
              onUpdateProfile(finalMapped.profile);
              onUpdateMembers(finalMapped.members);
              setViewMode('main');
              void syncHouseholdData();
            } catch (err) {
              setBackendSyncError(
                err instanceof Error
                  ? `Failed to create household: ${err.message}. Please ensure you are logged in and backend is running.`
                  : 'Failed to create household in backend.'
              );
              setViewMode('main');
            }
          }}
        />
      </div>
    );
  }

  if (viewMode === 'join') {
    return (
      <div className="w-full min-h-screen bg-[#FAF7EF] text-[#202820]">
        <DashboardHeader
          currentLang={currentLang}
          unreadCount={0}
          onOpenLanguage={onOpenLanguage}
          onOpenNotifications={() => {}}
          onNavigateHome={onNavigateHome}
        />
        <JoinHouseholdFlow
          currentLang={currentLang}
          citizenPhone={citizenPhone}
          citizenName={householdProfile.headName}
          onCancel={() => setViewMode('main')}
          onRequestSubmitted={(pendingProfile) => {
            pendingJoinTargetRef.current = {
              householdId: pendingProfile.householdId || '',
              householdName: pendingProfile.householdName || '',
            };
            if (!hasHousehold || effectivePending || effectiveRejected) {
              onUpdateProfile(pendingProfile);
            }
            setViewMode('main');
            void syncHouseholdData();
          }}
        />
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-[#FAF7EF] text-[#202820] flex flex-col">
      <DashboardHeader
        currentLang={currentLang}
        unreadCount={0}
        onOpenLanguage={onOpenLanguage}
        onOpenNotifications={() => {}}
        onNavigateHome={onNavigateHome}
      />

      <main className="px-4 sm:px-5 pt-3 pb-8 space-y-4">
        <button
          type="button"
          onClick={onNavigateBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#155B4D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className={isTamil ? 'font-tamil' : ''}>
            {isOnboarding
              ? isTamil
                ? 'சுயவிவரத்திற்குத் திரும்பு'
                : 'Back to Profile'
              : isTamil
              ? 'முகப்புக்குத் திரும்பு'
              : 'Back to Dashboard'}
          </span>
        </button>

        <div className="space-y-2.5">
          <h1 className={`text-xl font-bold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'குடும்ப மேலாண்மை' : 'Household Management'}
          </h1>
          {hasHousehold && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setViewMode('join')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white text-[#155B4D] border border-[#CFE4D4] text-xs font-bold cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                <span className={isTamil ? 'font-tamil' : ''}>
                  {isTamil ? 'குடும்பத்தில் சேர்' : 'Join Household'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('create')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#E8F3EB] text-[#155B4D] border border-[#CFE4D4] text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span className={isTamil ? 'font-tamil' : ''}>
                  {isTamil ? 'புதிய குடும்பம்' : 'New Household'}
                </span>
              </button>
            </div>
          )}
        </div>



        {/* HOUSEHOLD REMOVED / DELETED POP-UP MODAL */}
        {householdRemovalNotice && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="w-full max-w-[380px] bg-white border border-red-200 rounded-2xl p-5 space-y-4 shadow-xl">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0 text-red-600">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className={`text-base font-bold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
                    {householdRemovalNotice.type === 'deleted'
                      ? isTamil
                        ? 'குடும்பம் நீக்கப்பட்டது'
                        : 'Household Deleted'
                      : isTamil
                      ? 'குடும்பத்திலிருந்து நீக்கப்பட்டீர்கள்'
                      : 'Removed from Household'}
                  </h3>
                  <p className={`text-xs sm:text-sm text-[#555B54] mt-1 leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
                    {householdRemovalNotice.type === 'deleted'
                      ? isTamil
                        ? `"${householdRemovalNotice.householdName}" குடும்பம் அதன் நிர்வாகியால் நீக்கப்பட்டது.`
                        : `The household "${householdRemovalNotice.householdName}" was deleted by its administrator.`
                      : isTamil
                      ? `"${householdRemovalNotice.householdName}" குடும்பத்திலிருந்து நிர்வாகியால் நீங்கள் நீக்கப்பட்டீர்கள்.`
                      : `You were removed from "${householdRemovalNotice.householdName}" by the household administrator.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHouseholdRemovalNotice(null);
                  try {
                    localStorage.removeItem('urimai_aram_household_notice');
                  } catch {
                    // ignore
                  }
                }}
                className={`w-full py-2.5 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                  isTamil ? 'font-tamil' : ''
                }`}
              >
                {isTamil ? 'சரி' : 'Got it'}
              </button>
            </div>
          </div>
        )}

        {/* BACKEND SYNC ERROR */}
        {backendSyncError && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-3 text-xs text-red-700 font-semibold">
            {backendSyncError}
          </div>
        )}

        {/* BACKEND DUAL-FACTOR HOUSEHOLD INVITATIONS */}
        {backendInvitations.length > 0 && (
          <div className="bg-[#FFF9E6] border border-[#E5A824]/40 rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#B45309]" />
              <h2 className={`text-sm font-bold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'குடும்ப அழைப்புகள் (ஆதார் + கைபேசி சரிபார்ப்பு)' : 'Household Invitations Found'}
              </h2>
            </div>
            {backendInvitations.map((inv) => (
              <div key={inv.member_id} className="bg-white rounded-xl p-3 border border-[#E5DFD4] space-y-2.5">
                <div>
                  <p className="text-sm font-bold text-[#20231F]">{inv.household_name}</p>
                  <p className="text-xs text-[#555B54]">
                    {isTamil ? 'தலைவர்' : 'Head'}: {inv.head_name} • {inv.district || 'Tamil Nadu'} •{' '}
                    {isTamil ? 'உறவு' : 'Relation'}: {inv.relation}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleRespondInvitation(inv.member_id, 'accept')}
                    className="flex-1 py-2 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white font-bold text-xs cursor-pointer"
                  >
                    {isTamil ? 'ஏற்கவும்' : 'Accept'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRespondInvitation(inv.member_id, 'decline')}
                    className="flex-1 py-2 rounded-xl bg-white border border-[#D5DCD2] text-[#555B54] font-bold text-xs cursor-pointer"
                  >
                    {isTamil ? 'நிராகரி' : 'Decline'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* EMPTY STATE: No Household */}
        {!hasHousehold && !effectivePending && !effectiveRejected && (
          <div className="bg-white rounded-2xl border border-[#E5DFD4] p-5 text-center space-y-4 shadow-2xs">
            <div className="w-12 h-12 rounded-full bg-[#E8F3EB] text-[#155B4D] flex items-center justify-center mx-auto">
              <Home className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className={`text-base font-bold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'நீங்கள் இன்னும் எந்தக் குடும்பத்திலும் இணையவில்லை' : 'No Household Linked Yet'}
              </h2>
              <p className={`text-xs text-[#555B54] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil
                  ? 'உங்கள் குடும்ப உறுப்பினர்கள் மற்றும் ஆண்டு வருமான விவரங்களைச் சேர்ப்பதன் மூலம் பொருத்தமான நலத்திட்டங்களைக் கண்டறியலாம்.'
                  : 'Create a household or join an existing one to discover welfare schemes tailored to your family.'}
              </p>
            </div>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => setViewMode('create')}
                className={`w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white font-bold text-[13.5px] sm:text-sm leading-snug cursor-pointer ${isTamil ? 'font-tamil' : ''}`}
              >
                {isTamil ? 'புதிய குடும்பம் உருவாக்கு' : 'Create New Household'}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('join')}
                className={`w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#FBF7EF] hover:bg-[#EFECE6] text-[#155B4D] border border-[#CFE4D4] font-bold text-[13.5px] sm:text-sm leading-snug cursor-pointer ${isTamil ? 'font-tamil' : ''}`}
              >
                {isTamil ? 'குடும்பத்தில் சேர்' : 'Join Existing Household'}
              </button>
              {onContinueWithoutHousehold && (
                <div className="pt-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="h-px flex-1 bg-[#E5DFD4]" />
                    <span className={`text-[11px] font-medium text-[#6B726A] ${isTamil ? 'font-tamil' : ''}`}>
                      {isTamil ? 'அல்லது' : 'or'}
                    </span>
                    <div className="h-px flex-1 bg-[#E5DFD4]" />
                  </div>
                  <button
                    type="button"
                    onClick={onContinueWithoutHousehold}
                    className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF7EF] text-[#20231F] border border-[#E5DFD4] font-semibold text-[13.5px] sm:text-sm leading-snug cursor-pointer transition-colors ${isTamil ? 'font-tamil' : ''}`}
                  >
                    {isTamil ? 'முகப்புக்குச் செல்லவும்' : 'Continue to Dashboard'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PENDING / REJECTED STATE */}
        {(effectivePending || effectiveRejected) && (
          <div className="bg-white rounded-2xl border border-[#E5DFD4] p-4 sm:p-5 space-y-3.5 shadow-2xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    effectivePending
                      ? 'bg-[#FFF8E6] border-[#F3DFB1] text-[#B87A00]'
                      : 'bg-red-50 border-red-200 text-red-600'
                  }`}
                >
                  {effectivePending ? <Clock className="w-5 h-5 animate-pulse" /> : <XCircle className="w-5 h-5" />}
                </div>
                <div className="min-w-0">
                  <h2 className={`text-sm sm:text-base font-bold text-[#20231F] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
                    {effectivePending
                      ? isTamil
                        ? 'ஒப்புதல் நிலுவையில் உள்ளது'
                        : 'Membership Request Pending'
                      : isTamil
                      ? 'கோரிக்கை நிராகரிக்கப்பட்டது'
                      : 'Membership Request Declined'}
                  </h2>
                  <p className={`text-[11px] text-[#6B726A] mt-0.5 ${isTamil ? 'font-tamil' : ''}`}>
                    {effectivePending
                      ? isTamil
                        ? 'நிர்வாகியின் ஒப்புதலுக்காகக் காத்திருக்கிறது'
                        : 'Awaiting administrator review'
                      : isTamil
                      ? 'வேறு அழைப்புக் குறியீட்டை முயற்சிக்கவும்'
                      : 'You can try another code or create a household'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void syncHouseholdData()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#E8F3EB] hover:bg-[#DDF0E1] text-[#155B4D] text-[11px] font-bold shrink-0 cursor-pointer transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isTamil ? 'புதுப்பி' : 'Refresh'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4]">
              <div className="min-w-0">
                <p className={`text-[10px] font-semibold uppercase tracking-wider text-[#6B726A] ${isTamil ? 'font-tamil' : ''}`}>
                  {isTamil ? 'கோரப்பட்ட குடும்பம்' : 'Requested Household'}
                </p>
                <p className="text-sm font-bold text-[#20231F] truncate mt-0.5">
                  {activePendingReq?.household_name || pendingJoinTargetRef.current?.householdName || latestMyJoinReq?.household_name || householdProfile.householdName || 'Household'}
                </p>
              </div>
              <span
                className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                  effectivePending
                    ? 'bg-[#FFF3D6] text-[#9A6500] border border-[#F0D79A]'
                    : 'bg-red-50 text-red-700 border border-red-200'
                } ${isTamil ? 'font-tamil' : ''}`}
              >
                {effectivePending
                  ? isTamil
                    ? 'நிலுவையில்'
                    : 'Pending'
                  : isTamil
                  ? 'நிராகரிக்கப்பட்டது'
                  : 'Declined'}
              </span>
            </div>

            <p className={`text-xs text-[#555B54] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
              {effectivePending
                ? isTamil
                  ? 'குடும்ப நிர்வாகி உங்கள் கோரிக்கையைப் பரிசீலித்து ஒப்புதல் அளித்த பின் குடும்ப விவரங்கள் தானாகத் தெரியும்.'
                  : 'Once the household administrator approves your request, your household details will appear here.'
                : isTamil
                ? 'நீங்கள் புதிய குடும்பத்தை உருவாக்கலாம் அல்லது வேறு அழைப்புக் குறியீட்டைப் பயன்படுத்தலாம்.'
                : 'Your join request was declined. You can create a new household or try another invite code.'}
            </p>

            {effectiveRejected && (
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateProfile({ ...householdProfile, householdName: '', headName: '', membershipStatus: 'none' });
                    setViewMode('join');
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  {isTamil ? 'மீண்டும் சேர முயற்சி' : 'Try Another Invite Code'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProfile({ ...householdProfile, householdName: '', headName: '', membershipStatus: 'none' })
                  }
                  className="flex-1 py-2.5 rounded-xl bg-white hover:bg-[#F5F1E8] border border-[#E5DFD4] text-xs font-bold text-[#20231F] cursor-pointer transition-colors"
                >
                  {isTamil ? 'புதிய குடும்பம்' : 'Create Household'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* ACTIVE HOUSEHOLD VIEW */}
        {hasHousehold && (householdProfile.membershipStatus !== 'pending' && householdProfile.membershipStatus !== 'rejected') && (
          <>
            {justApprovedBanner && (
              <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#155B4D] text-white text-xs font-bold shadow-md animate-pulse">
                <CheckCircle2 className="w-4 h-4 text-[#FCE8A2] shrink-0" />
                <span className={isTamil ? 'font-tamil' : ''}>
                  {isTamil
                    ? `ஒப்புதல் அளிக்கப்பட்டது! ${justApprovedName ? `"${justApprovedName}" ` : ''}குடும்பத்தில் இணைந்தீர்கள்.`
                    : `Approved! Welcome to ${justApprovedName ? `"${justApprovedName}"` : 'the household'}.`}
                </span>
              </div>
            )}
            {/* A. Household Overview Card (Elevated Pale-Green Layout) */}
            <section className="bg-[#EAF1DF] border border-[#CFE0C5] rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-[0_4px_16px_rgba(20,91,69,0.06)]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-12 h-12 rounded-2xl bg-[#DCE9D5] border border-[#C6DABF] flex items-center justify-center text-[#155B4D] shrink-0">
                    <Users className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <h2 className="text-lg font-extrabold text-[#145B45] leading-snug break-words pl-0.5">
                      {householdProfile.householdName || `${householdProfile.headName}'s Household`}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-[#F7DC7E] text-[#6B4E00]">
                        {isAdmin
                          ? (isTamil ? 'குடும்ப நிர்வாகி' : 'Administrator')
                          : (isTamil ? 'குடும்ப உறுப்பினர்' : 'Member')}
                      </span>
                      <span className="text-xs font-medium text-[#3F5347]">
                        {householdProfile.district || (isTamil ? 'மாவட்டம் இல்லை' : 'District not set')}
                      </span>
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setIsHouseholdModalOpen(true)}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white hover:bg-[#FBF7EF] border border-[#BBD0B5] text-[#155B4D] text-[11px] font-bold cursor-pointer shadow-2xs"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>{isTamil ? 'திருத்து' : 'Edit'}</span>
                  </button>
                )}
              </div>

              <div className="bg-[#F3F8EE] border border-[#D4E2C6] rounded-2xl p-3 grid grid-cols-2 gap-3 text-xs">
                <div className="flex items-center gap-2.5 border-r border-[#D4E2C6] pr-2">
                  <Users className="w-5 h-5 text-[#155B4D] shrink-0" />
                  <div>
                    <p className="text-[#556B5D] text-[11px]">{isTamil ? 'உறுப்பினர்கள்' : 'Members'}</p>
                    <p className="font-extrabold text-sm text-[#145B45]">{householdMembers.length}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 pl-1">
                  <CreditCard className="w-5 h-5 text-[#155B4D] shrink-0" />
                  <div>
                    <p className="text-[#556B5D] text-[11px]">{isTamil ? 'குடும்ப ஆண்டு வருமானம்' : 'Annual Household Income'}</p>
                    <p className="font-extrabold text-sm text-[#145B45]">₹{(householdProfile.annualIncome || 0).toLocaleString()}</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Switch Household + Create/Join Actions */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className={`text-xs font-bold text-[#145B45] ${isTamil ? 'font-tamil' : ''}`}>
                  {isTamil ? 'குடும்பத்தை மாற்று' : 'Switch Household'}
                </p>
                <button
                  type="button"
                  onClick={() => void syncHouseholdData()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#155B4D] cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                  <span>{isTamil ? 'புதுப்பி' : 'Refresh'}</span>
                </button>
              </div>

              {savedHouseholds.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {savedHouseholds.map((item) => {
                    const isSelected = item.profile.householdId === householdProfile.householdId;
                    return (
                      <button
                        key={item.profile.householdId || item.profile.householdName}
                        type="button"
                        onClick={() => {
                          try {
                            if (item.profile.householdId) {
                              localStorage.setItem('urimai_aram_active_household_id', item.profile.householdId);
                            }
                          } catch {
                            // ignore
                          }
                          onUpdateProfile(item.profile);
                          onUpdateMembers(item.members);
                        }}
                        className={`shrink-0 text-left px-3.5 py-2.5 rounded-2xl border transition-all cursor-pointer min-w-[130px] ${
                          isSelected
                            ? 'bg-[#155B4D] text-white border-[#155B4D] shadow-xs'
                            : 'bg-white text-[#20231F] border-[#E5DFD4] hover:border-[#155B4D]'
                        }`}
                      >
                        <p className="text-xs font-bold truncate max-w-[130px]">
                          {item.profile.householdName || item.profile.headName}
                        </p>
                        <p className={`text-[10.5px] ${isSelected ? 'text-white/85' : 'text-[#6B726A]'}`}>
                          ({item.members.length}{' '}
                          {isTamil
                            ? item.members.length === 1
                              ? 'உறுப்பினர்'
                              : 'உறுப்பினர்கள்'
                            : item.members.length === 1
                            ? 'member'
                            : 'members'}
                          )
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* B & C. Household Details + Ration Card (2-column grid matching reference) */}
            <div className="grid grid-cols-2 gap-2.5">
              <section className="bg-white rounded-2xl border border-[#E5DFD4] p-3.5 space-y-2">
                <h3 className={`text-xs font-bold text-[#145B45] ${isTamil ? 'font-tamil' : ''}`}>
                  {isTamil ? 'குடும்ப விவரங்கள்' : 'Household Details'}
                </h3>
                <div className="text-[11px] text-[#555B54] space-y-1">
                  <p className="truncate">
                    <strong>{isTamil ? 'நிர்வாகி:' : 'Administrator:'}</strong> {householdProfile.headName}
                  </p>
                  <p className="truncate">
                    <strong>{isTamil ? 'இடம்:' : 'Location:'}</strong> {householdProfile.district}
                  </p>
                </div>
              </section>

              <section
                onClick={() => {
                  if (isAdmin) setIsHouseholdModalOpen(true);
                }}
                className={`bg-white rounded-2xl border border-[#E5DFD4] p-3.5 space-y-2 ${
                  isAdmin ? 'cursor-pointer hover:border-[#155B4D]/50 transition-colors' : ''
                }`}
              >
                <h3 className={`text-xs font-bold text-[#145B45] ${isTamil ? 'font-tamil' : ''}`}>
                  {isTamil ? 'ரேஷன் அட்டை' : 'Ration Card'}
                </h3>
                <div className="text-[11px] text-[#555B54] space-y-1">
                  <p className="truncate">
                    <strong>{isTamil ? 'வகை:' : 'Category:'}</strong>{' '}
                    {householdProfile.hasRationCard === false
                      ? (isTamil ? 'இல்லை' : 'None')
                      : (householdProfile.rationCardCategory || 'Not provided')}
                  </p>
                  <p className="truncate">
                    <strong>{isTamil ? 'எண்:' : 'Card Number:'}</strong>{' '}
                    {maskRationNumber(householdProfile.rationCardNumber)}
                  </p>
                </div>
              </section>
            </div>

            {/* D. Household Members */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#155B4D]" />
                  <h3 className={`text-sm font-bold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
                    {isTamil ? `குடும்ப உறுப்பினர்கள் (${householdMembers.length})` : `Household Members (${householdMembers.length})`}
                  </h3>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#155B4D] text-white text-xs font-bold cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{isTamil ? 'சேர்' : 'Add Member'}</span>
                  </button>
                )}
              </div>

              {householdMembers.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#E5DFD4] p-4 text-center text-xs text-[#555B54]">
                  {isTamil ? 'உறுப்பினர்கள் இன்னும் சேர்க்கப்படவில்லை.' : 'No members added yet.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {householdMembers.map((member) => (
                    <div
                      key={member.id}
                      className="bg-white rounded-2xl border border-[#E5DFD4] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <MemberAvatar
                          avatarType={
                            member.gender === 'Female' || member.gender === 'Other'
                              ? member.age < 18
                                ? 'girl_daughter'
                                : 'female_spouse'
                              : member.age < 18
                              ? 'boy_son'
                              : 'male_head'
                          }
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#20231F] truncate">
                            {isTamil ? member.nameTa || member.name : member.name}
                          </p>
                          <p className="text-xs text-[#555B54]">
                            {isTamil ? member.relationTa || member.relation : member.relation} • {member.age} {isTamil ? 'வயது' : 'yrs'}
                          </p>
                        </div>
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingMember(member)}
                            className="p-2 rounded-lg text-[#155B4D] hover:bg-[#E8F3EB] cursor-pointer"
                            aria-label="Edit member"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {member.relation?.toLowerCase() !== 'self' &&
                            member.name.trim().toLowerCase() !==
                              (householdProfile.headName || '').trim().toLowerCase() &&
                            (confirmDeleteId === member.id ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteMember(member.id)}
                                className="px-2 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                              >
                                {isTamil ? 'உறுதி' : 'Confirm'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(member.id)}
                                className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                                aria-label="Remove member"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* E. Admin Invitation & Join Requests */}
            {isAdmin && (
              <section className="bg-white rounded-2xl border border-[#E5DFD4] p-4 space-y-3">
                <div className="flex items-center gap-2 text-[#155B4D] font-bold text-sm">
                  <Shield className="w-4 h-4" />
                  <span className={isTamil ? 'font-tamil' : ''}>
                    {isTamil ? 'அழைப்புக் குறியீடு & கோரிக்கைகள்' : 'Invitation Code & Join Requests'}
                  </span>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4]">
                  <div>
                    <p className="text-[11px] text-[#6B726A]">{isTamil ? 'அழைப்புக் குறியீடு' : 'Invite Code'}</p>
                    <p className="text-sm font-bold text-[#20231F] tracking-wider">
                      {householdProfile.inviteCode || '—'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E8F3EB] text-[#155B4D] text-xs font-bold cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? (isTamil ? 'நகலெடுக்கப்பட்டது' : 'Copied') : (isTamil ? 'நகலெடு' : 'Copy')}</span>
                  </button>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#20231F]">
                      {isTamil
                        ? `நிலுவையில் உள்ள குடும்பக் கோரிக்கைகள் (${pendingJoinRequests.length})`
                        : `Pending Household Requests (${pendingJoinRequests.length})`}
                    </p>
                    <button
                      type="button"
                      onClick={() => void syncHouseholdData()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#155B4D] hover:underline cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                      <span>{isTamil ? 'புதுப்பி' : 'Refresh'}</span>
                    </button>
                  </div>

                  {pendingJoinRequests.length === 0 ? (
                    <div className="p-3.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] text-xs text-[#6B726A] text-center">
                      {isTamil
                        ? 'நிலுவையில் உள்ள சேரக் கோரிக்கைகள் எதுவுமில்லை.'
                        : 'No pending household join requests right now.'}
                    </div>
                  ) : (
                    pendingJoinRequests.map((req) => {
                      const applicantName = (req.requester_name || 'Citizen Applicant').trim();
                      const initial = applicantName.charAt(0).toUpperCase() || 'C';
                      const formattedOccupation = req.requester_occupation
                        ? req.requester_occupation
                            .replace(/_/g, ' ')
                            .replace(/\b\w/g, (ch) => ch.toUpperCase())
                        : null;
                      const detailParts = [
                        req.relation,
                        req.requester_age ? `${req.requester_age} ${isTamil ? 'வயது' : 'yrs'}` : null,
                        req.requester_gender || null,
                        formattedOccupation,
                      ].filter(Boolean);
                      const formattedDate = req.created_at
                        ? new Date(req.created_at).toLocaleDateString(isTamil ? 'ta-IN' : 'en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : null;

                      return (
                        <div key={req.id} className="p-3.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] space-y-3">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-[#E8F3EB] border border-[#CFE4D4] text-[#155B4D] font-bold text-sm flex items-center justify-center shrink-0">
                                {initial}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-[#20231F] truncate">
                                  {applicantName}
                                </p>
                                <p className="text-[11px] text-[#555B54] leading-snug mt-0.5">
                                  {detailParts.join(' · ')}
                                </p>
                              </div>
                            </div>
                            {formattedDate && (
                              <span className="shrink-0 text-[10px] font-medium text-[#6B726A] bg-white px-2 py-0.5 rounded-md border border-[#E5DFD4]">
                                {formattedDate}
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-0.5">
                            <button
                              type="button"
                              disabled={decidingRequestId === req.id}
                              onClick={() => void handleDecideJoinRequest(req, 'rejected')}
                              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-red-50 text-red-700 border border-red-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${
                                isTamil ? 'font-tamil' : ''
                              }`}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{isTamil ? 'நிராகரி' : 'Reject'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={decidingRequestId === req.id}
                              onClick={() => void handleDecideJoinRequest(req, 'approved')}
                              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${
                                isTamil ? 'font-tamil' : ''
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{isTamil ? 'ஏற்கவும்' : 'Approve'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            )}
            {onContinueToReview && (
              <button
                type="button"
                onClick={onContinueToReview}
                className={`w-full py-3.5 px-4 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white font-bold text-sm leading-snug shadow-sm cursor-pointer ${
                  isTamil ? 'font-tamil' : ''
                }`}
              >
                {isTamil ? 'தகுதி சரிபார்ப்புக்குச் செல்லவும்' : 'Continue to Review & Eligibility'}
              </button>
            )}
            <div className="rounded-2xl border border-red-200/80 bg-white p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center shrink-0 text-red-600">
                  {isAdmin ? <Trash2 className="w-4 h-4" /> : <LogOut className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <p className={`text-xs font-bold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
                    {isAdmin
                      ? isTamil
                        ? 'குடும்பத்தை நீக்கு'
                        : 'Delete Household'
                      : isTamil
                      ? 'குடும்பத்திலிருந்து வெளியேறு'
                      : 'Leave Household'}
                  </p>
                  <p className={`text-[11px] text-[#6B726A] truncate ${isTamil ? 'font-tamil' : ''}`}>
                    {isAdmin
                      ? isTamil
                        ? 'இந்தக் குடும்பத்தை நிரந்தரமாக நீக்கவும்'
                        : 'Permanently remove this household'
                      : isTamil
                      ? 'இந்தக் குடும்பத்திலிருந்து உங்களை நீக்கவும்'
                      : 'Remove yourself from this household'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmInput('');
                  setDeleteHouseholdError(null);
                  setIsDeleteHouseholdModalOpen(true);
                }}
                className={`shrink-0 px-3 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition-colors cursor-pointer ${
                  isTamil ? 'font-tamil' : ''
                }`}
              >
                {isAdmin
                  ? isTamil
                    ? 'நீக்கு'
                    : 'Delete'
                  : isTamil
                  ? 'வெளியேறு'
                  : 'Leave'}
              </button>
            </div>
          </>
        )}
      </main>

      <AddMemberModal
        isOpen={isAddModalOpen}
        currentLang={currentLang}
        onAdd={handleAddNewMember}
        onClose={() => setIsAddModalOpen(false)}
      />

      <EditMemberModal
        isOpen={Boolean(editingMember)}
        currentLang={currentLang}
        member={editingMember}
        onSave={handleSaveEditedMember}
        onDelete={handleDeleteMember}
        onClose={() => setEditingMember(null)}
      />

      <UpdateHouseholdModal
        isOpen={isHouseholdModalOpen}
        currentLang={currentLang}
        profile={householdProfile}
        onSave={async (updated) => {
          setBackendSyncError(null);
          if (apiConfig.baseUrl && isUuid(householdProfile.householdId)) {
            try {
              await ensureBackendAuth(citizenPhone, updated.headName);
              await updateHousehold(householdProfile.householdId!, {
                household_name: updated.householdName || `${updated.headName}'s Household`,
                head_name: updated.headName,
                head_name_ta: updated.headNameTa || '',
                district: updated.district || '',
                taluk: updated.taluk || '',
                area_type: updated.areaType || 'rural',
                housing_type: updated.housingType === 'own' ? 'own' : 'rented',
                annual_income: Number(updated.annualIncome) || 0,
                has_ration_card: Boolean(updated.rationCardNumber || updated.hasRationCard),
                ration_card_category: updated.rationCardCategory || null,
              });
              await syncHouseholdData();
              return;
            } catch (err) {
              setBackendSyncError(
                err instanceof Error ? err.message : 'Failed to update household details.'
              );
              return;
            }
          }
          onUpdateProfile(updated);
        }}
        onClose={() => setIsHouseholdModalOpen(false)}
      />

      {isDeleteHouseholdModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-[400px] bg-[#FBF7EF] rounded-2xl border border-[#E5DFD4] p-5 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0 text-red-600">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className={`text-base font-bold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
                  {isAdmin
                    ? isTamil
                      ? 'குடும்பத்தை நிரந்தரமாக நீக்கவா?'
                      : 'Delete Household Permanently?'
                    : isTamil
                    ? 'குடும்பத்திலிருந்து வெளியேறவா?'
                    : 'Leave Household?'}
                </h2>
                <p className={`text-xs text-[#555B54] mt-1 leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
                  {isAdmin
                    ? isTamil
                      ? 'இது இந்தக் குடும்பத்தையும் அதன் அனைத்து உறுப்பினர் இணைப்புகளையும் நிரந்தரமாக நீக்கும்.'
                      : 'This will permanently delete this household and all of its member associations.'
                    : isTamil
                    ? 'நீங்கள் இந்தக் குடும்பத்திலிருந்து நீக்கப்படுவீர்கள்.'
                    : 'You will be removed from this household.'}
                </p>
              </div>
            </div>

            {isAdmin && expectedHouseholdName && (
              <div className="space-y-2">
                <label className={`block text-xs font-semibold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
                  {isTamil ? (
                    <>
                      உறுதிப்படுத்த <span className="font-bold text-red-700 bg-red-50 px-1.5 py-0.5 rounded">{expectedHouseholdName}</span> என உள்ளிடவும்:
                    </>
                  ) : (
                    <>
                      Type <span className="font-bold text-red-700 bg-red-50 px-1.5 py-0.5 rounded">{expectedHouseholdName}</span> to confirm:
                    </>
                  )}
                </label>
                <input
                  type="text"
                  value={deleteConfirmInput}
                  onChange={(e) => {
                    setDeleteConfirmInput(e.target.value);
                    if (deleteHouseholdError) setDeleteHouseholdError(null);
                  }}
                  placeholder={expectedHouseholdName}
                  autoFocus
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E5DFD4] text-sm text-[#20231F] focus:outline-none focus:border-red-500"
                />
              </div>
            )}

            {deleteHouseholdError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {deleteHouseholdError}
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={isDeletingHousehold}
                onClick={() => {
                  setIsDeleteHouseholdModalOpen(false);
                  setDeleteConfirmInput('');
                  setDeleteHouseholdError(null);
                }}
                className={`flex-1 py-2.5 rounded-xl bg-white hover:bg-[#EFECE6] text-[#20231F] border border-[#E5DFD4] text-xs font-bold cursor-pointer disabled:opacity-60 ${
                  isTamil ? 'font-tamil' : ''
                }`}
              >
                {isTamil ? 'ரத்து செய்' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={
                  isDeletingHousehold ||
                  (isAdmin && Boolean(expectedHouseholdName) && deleteConfirmInput.trim() !== expectedHouseholdName)
                }
                onClick={() => void handleConfirmDeleteOrLeaveHousehold()}
                className={`flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  isTamil ? 'font-tamil' : ''
                }`}
              >
                {isDeletingHousehold
                  ? isTamil
                    ? 'நீக்கப்படுகிறது...'
                    : 'Deleting...'
                  : isAdmin
                  ? isTamil
                    ? 'குடும்பத்தை நீக்கு'
                    : 'Delete Household'
                  : isTamil
                  ? 'வெளியேறு'
                  : 'Leave Household'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
