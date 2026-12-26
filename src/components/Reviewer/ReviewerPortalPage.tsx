import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  History,
  LogOut,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react';
import {
  loadStaffStore,
  SchemeLifecycleStatus,
  transitionSchemeStatus,
} from '../../data/staffCatalogStore';
import { Language } from '../../types';

interface ReviewerPortalPageProps {
  currentLang: Language;
  staffName: string;
  onLogout: () => void;
}

type ReviewerTab = 'queue' | 'live' | 'audit' | 'account';

export const ReviewerPortalPage: React.FC<ReviewerPortalPageProps> = ({
  staffName,
  onLogout,
}) => {
  const [tab, setTab] = useState<ReviewerTab>('queue');
  const [store, setStore] = useState(loadStaffStore);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState('');

  const pendingQueue = useMemo(
    () => store.schemes.filter((s) => s.status === 'submitted'),
    [store.schemes]
  );

  const liveSchemes = useMemo(
    () => store.schemes.filter((s) => s.status === 'published' || s.status === 'suspended' || s.status === 'approved'),
    [store.schemes]
  );

  const handleDecision = (
    schemeId: string,
    newStatus: SchemeLifecycleStatus,
    action: string,
    requireReason: boolean
  ) => {
    const reason = (feedbackMap[schemeId] || '').trim();
    if (requireReason && !reason) {
      setErrorMsg('Please provide a reason or feedback before rejecting or suspending.');
      return;
    }
    setErrorMsg('');
    const next = transitionSchemeStatus(
      store,
      schemeId,
      newStatus,
      staffName || 'TN-REVIEWER-001',
      'reviewer',
      action,
      reason || undefined
    );
    setStore(next);
  };

  return (
    <div className="w-full min-h-screen bg-[#F7F4EE] text-[#20231F] flex flex-col pb-20">
      <header className="bg-[#1B3A4B] text-white px-4 py-3.5 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#E5A824]" />
          <div>
            <p className="text-[10px] uppercase tracking-wider text-white/75 font-semibold">
              URIMAI ARAM · Staff Console
            </p>
            <h1 className="text-sm font-bold leading-tight">Reviewer Portal</h1>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </header>

      <main className="flex-1 px-4 pt-4 space-y-4">
        <div className="p-2.5 rounded-xl bg-[#E8F0FE] border border-[#1967D2]/30 text-[11px] text-[#1E3A5F]">
          <strong>Role Boundary (Demo):</strong> Reviewers approve, reject, or suspend platform scheme records. This does <strong>not</strong> approve government welfare benefits for citizens.
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-xl font-medium">
            {errorMsg}
          </p>
        )}

        {/* REVIEW QUEUE */}
        {tab === 'queue' && (
          <div className="space-y-3">
            <h2 className="text-base font-bold text-[#1B3A4B]">
              Review Queue ({pendingQueue.length})
            </h2>

            {pendingQueue.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#E5DFD4] p-5 text-center text-xs text-[#555B54]">
                No pending scheme submissions awaiting review.
              </div>
            ) : (
              pendingQueue.map((s) => (
                <article key={s.schemeId} className="bg-white rounded-xl border border-[#E5DFD4] p-4 space-y-2.5">
                  <div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      Submitted · v{s.version}
                    </span>
                    <h3 className="text-sm font-bold text-[#20231F] mt-1">{s.schemeName}</h3>
                    <p className="text-[11px] text-[#6B726A]">
                      {s.department} · Author: {s.author}
                    </p>
                  </div>
                  <p className="text-xs text-[#4A524A]">{s.summary}</p>
                  <input
                    type="text"
                    value={feedbackMap[s.schemeId] || ''}
                    onChange={(e) =>
                      setFeedbackMap((prev) => ({ ...prev, [s.schemeId]: e.target.value }))
                    }
                    placeholder="Review comment / reason (required for reject)"
                    className="w-full px-3 py-2 rounded-lg bg-[#FBF7EF] border border-[#E5DFD4] text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleDecision(s.schemeId, 'published', 'APPROVED_AND_PUBLISHED', false)}
                      className="py-2 rounded-lg bg-[#155B4D] text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve & Publish</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(s.schemeId, 'rejected', 'REJECTED_CORRECTION_REQUESTED', true)}
                      className="py-2 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject / Revise</span>
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        )}

        {/* LIVE SCHEMES */}
        {tab === 'live' && (
          <div className="space-y-2.5">
            <h2 className="text-base font-bold text-[#1B3A4B]">Live & Suspended Schemes</h2>
            {liveSchemes.map((s) => (
              <article key={s.schemeId} className="bg-white rounded-xl border border-[#E5DFD4] p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#20231F] truncate">{s.schemeName}</p>
                  <p className="text-[11px] text-[#6B726A] uppercase font-bold">{s.status} · v{s.version}</p>
                </div>
                {s.status === 'published' ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleDecision(
                        s.schemeId,
                        'suspended',
                        'SCHEME_SUSPENDED',
                        false
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-50 text-orange-800 border border-orange-200 text-xs font-bold shrink-0 cursor-pointer"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    <span>Suspend</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      handleDecision(
                        s.schemeId,
                        'published',
                        'SCHEME_ACTIVATED',
                        false
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E8F3EB] text-[#155B4D] border border-[#CFE4D4] text-xs font-bold shrink-0 cursor-pointer"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>Activate</span>
                  </button>
                )}
              </article>
            ))}
          </div>
        )}

        {/* AUDIT HISTORY */}
        {tab === 'audit' && (
          <div className="space-y-2.5">
            <h2 className="text-base font-bold text-[#1B3A4B]">Audit History (Demo Log)</h2>
            {store.auditLog.map((a) => (
              <div key={a.id} className="bg-white rounded-xl border border-[#E5DFD4] p-3.5 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-[#20231F]">{a.schemeName}</p>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F0EBE1] text-[#20231F]">
                    {a.action}
                  </span>
                </div>
                <p className="text-[#555B54]">
                  {a.actor} ({a.role}) · {a.previousStatus ? `${a.previousStatus} → ` : ''}{a.newStatus}
                </p>
                {a.reason && <p className="text-[11px] text-[#6B726A]">{a.reason}</p>}
                <p className="text-[10px] text-[#8A9088]">{new Date(a.timestamp).toLocaleString()}</p>
              </div>
            ))}
          </div>
        )}

        {/* ACCOUNT */}
        {tab === 'account' && (
          <div className="bg-white rounded-xl border border-[#E5DFD4] p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-[#E8F0FE] text-[#1B3A4B] flex items-center justify-center">
                <User className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#20231F]">{staffName || 'TN-REVIEWER-001'}</p>
                <p className="text-xs text-[#1B3A4B] font-semibold">Role: Reviewer</p>
              </div>
            </div>
            <div className="text-xs text-[#555B54] bg-[#FBF7EF] p-3 rounded-lg space-y-1">
              <p>• Can review, approve, reject, activate, and suspend schemes.</p>
              <p className="text-[#B45309]">• Cannot create or author new draft schemes.</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="w-full py-2.5 rounded-xl border border-red-200 bg-red-50 text-red-700 font-bold text-xs cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        )}
      </main>

      {/* Fixed Reviewer Bottom Nav */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-white border-t border-[#E5DFD4] grid grid-cols-4 py-2 z-40">
        {(
          [
            { id: 'queue', label: 'Queue', icon: ClipboardCheck },
            { id: 'live', label: 'Live', icon: PlayCircle },
            { id: 'audit', label: 'Audit', icon: History },
            { id: 'account', label: 'Account', icon: User },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-0.5 text-[10.5px] font-bold cursor-pointer ${
                active ? 'text-[#1B3A4B]' : 'text-[#6B726A]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
