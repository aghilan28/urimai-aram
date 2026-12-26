import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  LayoutDashboard,
  LogOut,
  Plus,
  Search,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  createDraftScheme,
  loadStaffStore,
  SchemeLifecycleStatus,
  transitionSchemeStatus,
} from '../../data/staffCatalogStore';
import { Language, SchemeCategory } from '../../types';

interface AdminPortalPageProps {
  currentLang: Language;
  staffName: string;
  onOpenLanguage: () => void;
  onLogout: () => void;
}

type AdminTab = 'overview' | 'schemes' | 'sources' | 'account';

export const AdminPortalPage: React.FC<AdminPortalPageProps> = ({
  staffName,
  onLogout,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [store, setStore] = useState(loadStaffStore);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SchemeLifecycleStatus>('all');
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState('');

  // Draft creation form
  const [schemeName, setSchemeName] = useState('');
  const [schemeNameTa, setSchemeNameTa] = useState('');
  const [department, setDepartment] = useState('');
  const [category, setCategory] = useState<SchemeCategory>('health');
  const [summary, setSummary] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');

  const counts = useMemo(() => {
    const s = store.schemes;
    return {
      total: s.length,
      draft: s.filter((x) => x.status === 'draft').length,
      submitted: s.filter((x) => x.status === 'submitted').length,
      published: s.filter((x) => x.status === 'published').length,
      suspended: s.filter((x) => x.status === 'suspended').length,
      rejected: s.filter((x) => x.status === 'rejected').length,
    };
  }, [store.schemes]);

  const filteredSchemes = useMemo(() => {
    return store.schemes.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (
        searchQuery.trim() &&
        !s.schemeName.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !s.department.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [store.schemes, statusFilter, searchQuery]);

  const handleCreateDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schemeName.trim() || !department.trim() || !summary.trim()) {
      setFormError('Scheme name, department, and summary are mandatory.');
      return;
    }
    setFormError('');
    const next = createDraftScheme(store, {
      schemeName,
      schemeNameTa,
      department,
      category,
      summary,
      officialUrl,
      author: staffName || 'TN-ADMIN-001',
    });
    setStore(next);
    setSchemeName('');
    setSchemeNameTa('');
    setDepartment('');
    setSummary('');
    setOfficialUrl('');
    setIsCreating(false);
    setTab('schemes');
  };

  const handleSubmitForReview = (schemeId: string) => {
    const target = store.schemes.find((s) => s.schemeId === schemeId);
    if (!target) return;
    if (!target.schemeName.trim() || !target.department.trim() || !target.summary.trim()) {
      setFormError('Complete required scheme fields before submitting for review.');
      return;
    }
    const next = transitionSchemeStatus(
      store,
      schemeId,
      'submitted',
      staffName || 'TN-ADMIN-001',
      'admin',
      'SUBMITTED_FOR_REVIEW',
      'Submitted by Administrator for independent Reviewer approval.'
    );
    setStore(next);
  };

  const statusBadge = (status: SchemeLifecycleStatus) => {
    const styles: Record<SchemeLifecycleStatus, string> = {
      draft: 'bg-gray-100 text-gray-700',
      submitted: 'bg-amber-100 text-amber-800',
      approved: 'bg-blue-100 text-blue-800',
      published: 'bg-[#E8F3EB] text-[#155B4D]',
      rejected: 'bg-red-100 text-red-700',
      suspended: 'bg-orange-100 text-orange-800',
    };
    return (
      <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold uppercase ${styles[status]}`}>
        {status}
      </span>
    );
  };

  return (
    <div className="w-full min-h-screen bg-[#F7F4EE] text-[#20231F] flex flex-col pb-20">
      {/* Admin Header */}
      <header className="bg-[#155B4D] text-white px-4 py-3.5 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#E5A824]" />
          <div>
            <p className="text-[10px] uppercase tracking-wider text-white/75 font-semibold">
              URIMAI ARAM · Staff Console
            </p>
            <h1 className="text-sm font-bold leading-tight">Administrator Portal</h1>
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
        <div className="p-2.5 rounded-xl bg-[#FFF5D9] border border-[#E5A824]/40 text-[11px] text-[#3B3224]">
          <strong>Role Boundary (Demo):</strong> Administrators author, validate, and submit scheme changes. Independent approval is restricted to the Reviewer Portal.
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: 'Total Schemes', val: counts.total, color: 'text-[#155B4D]' },
                { label: 'Published', val: counts.published, color: 'text-[#155B4D]' },
                { label: 'Awaiting Review', val: counts.submitted, color: 'text-[#B45309]' },
                { label: 'Drafts', val: counts.draft, color: 'text-gray-700' },
              ].map((stat) => (
                <div key={stat.label} className="bg-white rounded-xl border border-[#E5DFD4] p-3.5">
                  <p className="text-[11px] text-[#6B726A] font-semibold">{stat.label}</p>
                  <p className={`text-2xl font-extrabold mt-0.5 ${stat.color}`}>{stat.val}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setIsCreating(true);
                setTab('schemes');
              }}
              className="w-full py-3 rounded-xl bg-[#155B4D] hover:bg-[#10483D] text-white font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Scheme Draft</span>
            </button>

            <section className="bg-white rounded-xl border border-[#E5DFD4] p-3.5 space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#155B4D]">
                Recent Activity (Demo Log)
              </h2>
              {store.auditLog.slice(0, 4).map((a) => (
                <div key={a.id} className="text-xs border-t border-[#F0EBE1] pt-2 first:border-t-0 first:pt-0">
                  <p className="font-bold text-[#20231F]">{a.schemeName} — {a.action}</p>
                  <p className="text-[11px] text-[#6B726A]">{a.actor} ({a.role}) · {a.newStatus}</p>
                </div>
              ))}
            </section>
          </div>
        )}

        {/* SCHEMES CATALOG */}
        {tab === 'schemes' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#155B4D]">Scheme Catalogue</h2>
              <button
                type="button"
                onClick={() => setIsCreating((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#155B4D] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isCreating ? 'Cancel' : 'New Scheme'}</span>
              </button>
            </div>

            {isCreating && (
              <form onSubmit={handleCreateDraft} className="bg-white rounded-xl border border-[#CFE4D4] p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-[#155B4D]">Create Scheme Draft</h3>
                {formError && <p className="text-xs text-red-700 bg-red-50 p-2 rounded-lg">{formError}</p>}
                <input
                  type="text"
                  value={schemeName}
                  onChange={(e) => setSchemeName(e.target.value)}
                  placeholder="Scheme Name (English) *"
                  className="w-full px-3 py-2 rounded-lg bg-[#FBF7EF] border border-[#E5DFD4] text-xs"
                />
                <input
                  type="text"
                  value={schemeNameTa}
                  onChange={(e) => setSchemeNameTa(e.target.value)}
                  placeholder="Scheme Name (Tamil)"
                  className="w-full px-3 py-2 rounded-lg bg-[#FBF7EF] border border-[#E5DFD4] text-xs font-tamil"
                />
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Administering Department *"
                  className="w-full px-3 py-2 rounded-lg bg-[#FBF7EF] border border-[#E5DFD4] text-xs"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SchemeCategory)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FBF7EF] border border-[#E5DFD4] text-xs"
                >
                  <option value="health">Health</option>
                  <option value="agriculture">Agriculture</option>
                  <option value="education">Education</option>
                  <option value="housing">Housing</option>
                  <option value="social">Social</option>
                </select>
                <textarea
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Short description / benefit summary *"
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg bg-[#FBF7EF] border border-[#E5DFD4] text-xs"
                />
                <input
                  type="url"
                  value={officialUrl}
                  onChange={(e) => setOfficialUrl(e.target.value)}
                  placeholder="Official URL (optional — do not mark verified unless confirmed)"
                  className="w-full px-3 py-2 rounded-lg bg-[#FBF7EF] border border-[#E5DFD4] text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#155B4D] text-white font-bold text-xs cursor-pointer"
                >
                  Save Draft
                </button>
              </form>
            )}

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#6B726A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search schemes..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-[#E5DFD4] text-xs"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | SchemeLifecycleStatus)}
                className="px-2.5 py-2 rounded-lg bg-white border border-[#E5DFD4] text-xs"
              >
                <option value="all">All</option>
                <option value="draft">Draft</option>
                <option value="submitted">Submitted</option>
                <option value="published">Published</option>
                <option value="rejected">Rejected</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>

            <div className="space-y-2.5">
              {filteredSchemes.map((s) => (
                <article key={s.schemeId} className="bg-white rounded-xl border border-[#E5DFD4] p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#20231F]">{s.schemeName}</h3>
                      <p className="text-[11px] text-[#6B726A]">
                        {s.department} · v{s.version}
                      </p>
                    </div>
                    {statusBadge(s.status)}
                  </div>
                  <p className="text-xs text-[#4A524A]">{s.summary}</p>
                  {s.reviewFeedback && s.status === 'rejected' && (
                    <p className="text-[11px] text-red-700 bg-red-50 p-2 rounded-lg">
                      <strong>Reviewer feedback:</strong> {s.reviewFeedback}
                    </p>
                  )}
                  {(s.status === 'draft' || s.status === 'rejected') && (
                    <button
                      type="button"
                      onClick={() => handleSubmitForReview(s.schemeId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#155B4D] text-white text-xs font-bold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit for Review</span>
                    </button>
                  )}
                  {s.status === 'submitted' && (
                    <p className="text-[11px] text-[#B45309] font-semibold">
                      Awaiting independent Reviewer decision.
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}

        {/* SOURCES REGISTRY */}
        {tab === 'sources' && (
          <div className="space-y-2.5">
            <h2 className="text-base font-bold text-[#155B4D]">Official Source Registry</h2>
            {store.schemes.map((s) => (
              <div key={s.schemeId} className="bg-white rounded-xl border border-[#E5DFD4] p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#20231F]">{s.schemeName}</p>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F3EB] text-[#155B4D]">
                    {s.officialUrl ? 'URL Recorded' : 'Unverified'}
                  </span>
                </div>
                <p className="text-xs text-[#6B726A]">{s.department}</p>
                {s.officialUrl ? (
                  <a
                    href={s.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#155B4D] font-semibold hover:underline break-all"
                  >
                    <Globe className="w-3 h-3 shrink-0" />
                    <span>{s.officialUrl}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ) : (
                  <p className="text-xs text-[#B45309]">Official source URL needs verification.</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ACCOUNT */}
        {tab === 'account' && (
          <div className="bg-white rounded-xl border border-[#E5DFD4] p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-[#E8F3EB] text-[#155B4D] flex items-center justify-center">
                <User className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#20231F]">{staffName || 'TN-ADMIN-001'}</p>
                <p className="text-xs text-[#155B4D] font-semibold">Role: Administrator</p>
              </div>
            </div>
            <div className="text-xs text-[#555B54] bg-[#FBF7EF] p-3 rounded-lg space-y-1">
              <p className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#155B4D]" />
                <span>Can author, validate, and submit scheme drafts.</span>
              </p>
              <p className="text-[#B45309]">Cannot approve, reject, or publish submissions.</p>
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

      {/* Fixed Admin Bottom Nav */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-white border-t border-[#E5DFD4] grid grid-cols-4 py-2 z-40">
        {(
          [
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'schemes', label: 'Schemes', icon: FileText },
            { id: 'sources', label: 'Sources', icon: Globe },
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
                active ? 'text-[#155B4D]' : 'text-[#6B726A]'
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
