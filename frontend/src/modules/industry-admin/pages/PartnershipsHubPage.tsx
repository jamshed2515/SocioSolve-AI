import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import {
  HandshakeIcon,
  Search,
  Plus,
  Building2,
  MapPin,
  Gift,
  Users,
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  ToggleLeft,
  ToggleRight,
  DollarSign,
  Calendar,
  Eye,
  Edit3,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import DashboardLayout from "../../../components/layouts/DashboardLayout";
import { useAuth } from "../../../context/AuthContext";
import partnershipService from "../services/partnershipService";
import CreateOpportunityModal from "../components/CreateOpportunityModal";
import ApplyOpportunityModal from "../components/ApplyOpportunityModal";
import OpportunityDetailsModal from "../components/OpportunityDetailsModal";
import {
  getApiErrorMessage,
  type AuthUserLite,
  type OpportunityStatus,
  type PartnershipApplication,
  type PartnershipOpportunity,
} from "../types";

const OFFER_TYPES = [
  "Mentorship",
  "Seed Funding",
  "Funding",
  "Dataset",
  "Lab Infrastructure",
  "Pilot Deployment",
  "Internship",
];

const CATEGORIES = [
  "Environment & Water",
  "Healthcare",
  "Education",
  "Agriculture",
  "Waste Management",
  "Smart Cities & Mobility",
  "Renewable Energy",
  "Other",
];

const OFFER_TYPE_BADGE: Record<string, string> = {
  Mentorship: "bg-blue-500/20 text-blue-300 border border-blue-500/30",
  "Seed Funding": "bg-amber-500/20 text-amber-300 border border-amber-500/30",
  Funding: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
  Dataset: "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30",
  "Lab Infrastructure": "bg-violet-500/20 text-violet-300 border border-violet-500/30",
  "Pilot Deployment": "bg-rose-500/20 text-rose-300 border border-rose-500/30",
  Internship: "bg-teal-500/20 text-teal-300 border border-teal-500/30",
};

type HubTab = "explore" | "my-applications" | "my-offers" | "incoming";

export default function PartnershipsHubPage() {
  const { user } = useAuth() as { user: AuthUserLite | null };
  const role = user?.role || "student";
  const isIndustry = role === "industry";
  const isStudent = role === "student";
  const isApprovedIndustry = isIndustry && user?.approvalStatus === "approved";

  const [tab, setTab] = useState<HubTab>(isIndustry ? "my-offers" : "explore");
  const [opportunities, setOpportunities] = useState<PartnershipOpportunity[]>([]);
  const [myOffers, setMyOffers] = useState<PartnershipOpportunity[]>([]);
  const [incomingApps, setIncomingApps] = useState<PartnershipApplication[]>([]);
  const [myApps, setMyApps] = useState<PartnershipApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("Active");

  const [createOpen, setCreateOpen] = useState(false);
  const [editingOpp, setEditingOpp] = useState<PartnershipOpportunity | null>(null);
  const [detailsOpp, setDetailsOpp] = useState<PartnershipOpportunity | null>(null);
  const [applyOpp, setApplyOpp] = useState<PartnershipOpportunity | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (typeFilter) params.type = typeFilter;
      if (categoryFilter) params.category = categoryFilter;
      if (statusFilter) params.status = statusFilter;

      const oppRes = await partnershipService.getOpportunities(params);
      setOpportunities(oppRes.data?.opportunities || []);

      if (isStudent) {
        const [myAppRes] = await Promise.allSettled([partnershipService.getMyApplications()]);
        if (myAppRes.status === "fulfilled") {
          setMyApps(myAppRes.value.data?.applications || []);
        } else {
          setErrorMsg(getApiErrorMessage(myAppRes.reason, "Failed to load your team applications."));
        }
      }
      if (isApprovedIndustry) {
        const [myOffRes, incRes] = await Promise.allSettled([
          partnershipService.getMyOpportunities(),
          partnershipService.getMyIncomingApplications(),
        ]);
        if (myOffRes.status === "fulfilled") {
          setMyOffers(myOffRes.value.data?.opportunities || []);
        } else {
          setErrorMsg(getApiErrorMessage(myOffRes.reason, "Failed to load your published offers."));
        }
        if (incRes.status === "fulfilled") {
          setIncomingApps(incRes.value.data?.applications || []);
        } else {
          setErrorMsg(getApiErrorMessage(incRes.reason, "Failed to load incoming team applications."));
        }
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Failed to load industry partnership opportunities.");
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, categoryFilter, statusFilter, isStudent, isApprovedIndustry]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const handleToggleOfferStatus = async (opp: PartnershipOpportunity) => {
    const nextStatus: OpportunityStatus = opp.status === "Active" ? "Closed" : "Active";
    try {
      await partnershipService.updateOpportunityStatus(opp.id, nextStatus);
      toast.success(`Offer marked as ${nextStatus}.`);
      void loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not update offer status."));
    }
  };

  const handleDecision = async (appId: string, decision: "Accepted" | "Rejected") => {
    setProcessingId(appId);
    try {
      const note = feedbackDraft[appId]?.trim() || null;
      await partnershipService.updateApplicationStatus(appId, decision, note);
      toast.success(`Application ${decision.toLowerCase()}!`);
      void loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not process decision."));
    } finally {
      setProcessingId(null);
    }
  };

  const appliedMap = new Map(myApps.map((a) => [a.partnershipId, a]));
  const totalGrantPool = opportunities.reduce((sum, o) => sum + (o.grantAmount || 0), 0);
  const totalSlotsCapacity = opportunities.reduce((sum, o) => sum + (o.maxTeams || 0), 0);
  const totalSlotsFilled = opportunities.reduce((sum, o) => sum + (o.acceptedTeamsCount || 0), 0);
  const uniqueOrgsCount = new Set(opportunities.map((o) => o.organizationName)).size;

  return (
    <DashboardLayout title="Industry Partnerships Hub">
      <div className="glass p-6 mb-5 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-primary-500/10 border-emerald-500/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <HandshakeIcon size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Industry Partnerships &amp; Grants Hub</h2>
              <p className="text-xs text-white/60 mt-0.5">
                Connect student innovation teams with corporate mentorship, seed funding, datasets, lab equipment &amp; pilot sites.
              </p>
            </div>
          </div>

          {isIndustry && (
            <button
              type="button"
              disabled={!isApprovedIndustry}
              onClick={() => {
                setEditingOpp(null);
                setCreateOpen(true);
              }}
              className="btn-primary text-sm bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/20 shrink-0"
              title={!isApprovedIndustry ? "Account approval required to publish offers" : ""}
            >
              <Plus size={16} /> Publish Resource Offer
            </button>
          )}
        </div>
      </div>

      {/* Live Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="glass p-3.5 border border-emerald-500/20 flex items-center justify-between">
          <div>
            <p className="text-[11px] text-white/55">Matching Offers</p>
            <p className="text-lg font-bold text-white tabular-nums">{opportunities.length}</p>
          </div>
          <span className="badge bg-emerald-500/15 text-emerald-300 text-[10px]">Live Hub</span>
        </div>
        <div className="glass p-3.5 border border-amber-500/20 flex items-center justify-between">
          <div>
            <p className="text-[11px] text-white/55">Grant Pool Visible</p>
            <p className="text-lg font-bold text-amber-300 tabular-nums">₹{totalGrantPool.toLocaleString("en-IN")}</p>
          </div>
          <DollarSign size={18} className="text-amber-400/70" />
        </div>
        <div className="glass p-3.5 border border-cyan-500/20 flex items-center justify-between">
          <div>
            <p className="text-[11px] text-white/55">Team Slots Filled</p>
            <p className="text-lg font-bold text-cyan-300 tabular-nums">{totalSlotsFilled} / {totalSlotsCapacity}</p>
          </div>
          <Users size={18} className="text-cyan-400/70" />
        </div>
        <div className="glass p-3.5 border border-violet-500/20 flex items-center justify-between">
          <div>
            <p className="text-[11px] text-white/55">Sponsoring Orgs</p>
            <p className="text-lg font-bold text-violet-300 tabular-nums">{uniqueOrgsCount}</p>
          </div>
          <Building2 size={18} className="text-violet-400/70" />
        </div>
      </div>

      {/* Role-Based Tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <button
          type="button"
          onClick={() => setTab("explore")}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
            tab === "explore"
              ? "bg-primary-500 text-white shadow-lg shadow-primary-500/20"
              : "bg-white/5 text-white/60 hover:text-white hover:bg-white/10"
          }`}
        >
          Browse Offers ({opportunities.length})
        </button>

        {isStudent && (
          <button
            type="button"
            onClick={() => setTab("my-applications")}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
              tab === "my-applications"
                ? "bg-violet-600 text-white shadow-lg shadow-violet-500/20"
                : "bg-white/5 text-white/60 hover:text-white hover:bg-white/10"
            }`}
          >
            My Team Applications ({myApps.length})
          </button>
        )}

        {isApprovedIndustry && (
          <>
            <button
              type="button"
              onClick={() => setTab("my-offers")}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
                tab === "my-offers"
                  ? "bg-emerald-600 text-white shadow-lg shadow-emerald-500/20"
                  : "bg-white/5 text-white/60 hover:text-white hover:bg-white/10"
              }`}
            >
              My Published Offers ({myOffers.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("incoming")}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
                tab === "incoming"
                  ? "bg-amber-600 text-white shadow-lg shadow-amber-500/20"
                  : "bg-white/5 text-white/60 hover:text-white hover:bg-white/10"
              }`}
            >
              Incoming Applications ({incomingApps.filter((a) => a.status === "Pending").length} pending)
            </button>
          </>
        )}
      </div>

      {/* Error State */}
      {errorMsg && (
        <div className="glass p-4 mb-6 border-red-500/30 bg-red-500/10 flex items-center justify-between gap-3 text-sm text-red-300">
          <span className="inline-flex items-center gap-2">
            <AlertCircle size={16} /> {errorMsg}
          </span>
          <button type="button" onClick={() => void loadData()} className="btn-ghost text-xs px-3 py-1.5">
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      {/* TAB: Explore Offers */}
      {tab === "explore" && (
        <div className="space-y-6">
          <div className="glass p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, org, resource..."
                className="input pl-9 py-2 text-sm"
              />
            </div>

            <select
              className="input py-2 text-sm"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">All Offer Types</option>
              {OFFER_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>

            <select
              className="input py-2 text-sm"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">All Target Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              className="input py-2 text-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="Active">Active Only</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          {loading ? (
            <div className="glass p-12 flex flex-col items-center justify-center gap-3 text-white/50 text-sm">
              <div className="w-7 h-7 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              Loading partnership opportunities...
            </div>
          ) : opportunities.length === 0 ? (
            <div className="glass p-12 text-center text-white/40 text-sm">
              No partnership opportunities match your current filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {opportunities.map((opp) => {
                const existingApp = appliedMap.get(opp.id);
                const accepted = opp.acceptedTeamsCount || 0;
                const maxTeams = opp.maxTeams || 1;
                const capacityPct = Math.min(100, Math.round((accepted / maxTeams) * 100));
                const isFull = accepted >= maxTeams;
                const isClosed = opp.status !== "Active";
                return (
                  <div
                    key={opp.id}
                    className="glass p-5 flex flex-col justify-between border border-white/10 hover:border-emerald-500/40 hover:-translate-y-0.5 transition-all duration-200"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className={`badge text-[11px] ${OFFER_TYPE_BADGE[opp.type] || "bg-emerald-500/20 text-emerald-300"}`}>
                          {opp.type}
                        </span>
                        <span
                          className={`badge text-[11px] ${
                            opp.status === "Active" ? "bg-cyan-500/20 text-cyan-300" : "bg-white/10 text-white/50"
                          }`}
                        >
                          {opp.status}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-white leading-snug">{opp.title}</h3>
                        <p className="text-xs text-primary-300 flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                          <span className="inline-flex items-center gap-1">
                            <Building2 size={13} /> {opp.organizationName}
                          </span>
                          {opp.district && (
                            <span className="text-white/50 inline-flex items-center gap-1">
                              <MapPin size={12} /> {opp.district}
                            </span>
                          )}
                        </p>
                      </div>

                      <p className="text-xs text-white/65 line-clamp-3 leading-relaxed">{opp.description}</p>

                      {opp.grantAmount > 0 && (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300 bg-amber-500/10 px-3 py-1.5 rounded-lg border border-amber-500/20">
                          <DollarSign size={14} /> Grant Pledge: ₹{opp.grantAmount.toLocaleString("en-IN")}
                        </div>
                      )}

                      {opp.resourcesOffered?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {opp.resourcesOffered.map((res, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-md bg-white/5 text-white/75 text-[11px] inline-flex items-center gap-1"
                            >
                              <Gift size={11} className="text-emerald-400" /> {res}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1">
                        {opp.targetCategories?.map((cat, idx) => (
                          <span key={idx} className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-300">
                            #{cat}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4 mt-4 border-t border-white/10 space-y-3">
                      <div>
                        <div className="flex items-center justify-between text-xs text-white/60 mb-1">
                          <span className="inline-flex items-center gap-1">
                            <Users size={13} /> Capacity
                          </span>
                          <span className="font-semibold text-white">
                            {accepted}/{maxTeams} Teams
                          </span>
                        </div>
                        <div className="h-1.5 bg-dark-900 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${isFull ? "bg-amber-500" : "bg-emerald-500"}`}
                            style={{ width: `${capacityPct}%` }}
                          />
                        </div>
                        {opp.deadline && (
                          <span className="text-[10px] text-white/40 mt-1.5 inline-flex items-center gap-1">
                            <Calendar size={10} /> Deadline {opp.deadline}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailsOpp(opp)}
                          className="btn-ghost text-xs px-3 py-1.5"
                        >
                          <Eye size={13} /> Details
                        </button>

                        {isStudent && (
                          existingApp ? (
                            <span
                              className={`badge text-xs ${
                                existingApp.status === "Accepted"
                                  ? "bg-green-500/20 text-green-300"
                                  : existingApp.status === "Rejected"
                                  ? "bg-red-500/20 text-red-300"
                                  : "bg-amber-500/20 text-amber-300"
                              }`}
                            >
                              {existingApp.status}
                            </span>
                          ) : isClosed ? (
                            <span className="badge text-xs bg-white/10 text-white/40">Closed</span>
                          ) : isFull ? (
                            <span className="badge text-xs bg-white/10 text-white/40">Quota Full</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setApplyOpp(opp)}
                              className="btn-primary text-xs px-3.5 py-1.5 bg-violet-600 hover:bg-violet-500"
                            >
                              <Send size={13} /> Apply Team
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: Student My Applications */}
      {tab === "my-applications" && isStudent && (
        <div className="glass p-6 space-y-4">
          <h3 className="text-base font-semibold text-white">Submitted Team Applications</h3>
          {loading ? (
            <div className="py-10 text-center text-white/50 text-sm">Loading applications...</div>
          ) : myApps.length === 0 ? (
            <p className="text-sm text-white/40 text-center py-10">
              You have not applied to any industry offers yet. Switch to &ldquo;Browse Offers&rdquo; to pitch your team!
            </p>
          ) : (
            <div className="space-y-3">
              {myApps.map((app) => (
                <div key={app.id} className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white">{app.partnershipTitle}</h4>
                      <p className="text-xs text-white/50">
                        Team: <strong className="text-violet-300">{app.teamName}</strong> · Submitted{" "}
                        {new Date(app.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`badge text-xs self-start ${
                        app.status === "Accepted"
                          ? "bg-green-500/20 text-green-300 border border-green-500/30"
                          : app.status === "Rejected"
                          ? "bg-red-500/20 text-red-300 border border-red-500/30"
                          : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                      }`}
                    >
                      {app.status}
                    </span>
                  </div>
                  <p className="text-xs text-white/70 bg-dark-800/70 p-3 rounded-lg border border-white/5">
                    {app.message}
                  </p>
                  {app.feedback && (
                    <p className="text-xs text-amber-300 italic">Partner Feedback: {app.feedback}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: Industry My Published Offers */}
      {tab === "my-offers" && isApprovedIndustry && (
        <div className="glass p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">Your Published Offers</h3>
            <button
              type="button"
              onClick={() => {
                setEditingOpp(null);
                setCreateOpen(true);
              }}
              className="btn-primary text-xs px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500"
            >
              <Plus size={14} /> New Offer
            </button>
          </div>
          {loading ? (
            <div className="py-10 text-center text-white/50 text-sm">Loading your offers...</div>
          ) : myOffers.length === 0 ? (
            <p className="text-sm text-white/40 text-center py-10">
              No offers published yet. Click &ldquo;Publish Resource Offer&rdquo; to post funding or mentorship!
            </p>
          ) : (
            <div className="space-y-3">
              {myOffers.map((opp) => (
                <div
                  key={opp.id}
                  className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge bg-emerald-500/20 text-emerald-300 text-[11px]">{opp.type}</span>
                      <span
                        className={`badge text-[11px] ${
                          opp.status === "Active"
                            ? "bg-cyan-500/20 text-cyan-300"
                            : opp.status === "Suspended"
                            ? "bg-red-500/20 text-red-300"
                            : "bg-white/10 text-white/50"
                        }`}
                      >
                        {opp.status}
                      </span>
                      <span className="text-xs text-white/55">
                        Capacity: <strong className="text-white">{opp.acceptedTeamsCount || 0}</strong>/{opp.maxTeams} Teams
                      </span>
                      {opp.grantAmount > 0 && (
                        <span className="text-xs text-amber-300 font-medium">
                          ₹{opp.grantAmount.toLocaleString("en-IN")}
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-white">{opp.title}</h4>
                    <p className="text-xs text-white/60 line-clamp-2">{opp.description}</p>
                    {opp.moderationNote && (
                      <p className="text-[11px] text-amber-300">Admin Note: {opp.moderationNote}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDetailsOpp(opp)}
                      className="btn-ghost text-xs px-3 py-2"
                    >
                      <Eye size={14} /> View
                    </button>
                    {opp.status !== "Suspended" && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingOpp(opp);
                            setCreateOpen(true);
                          }}
                          className="btn-ghost text-xs px-3 py-2"
                        >
                          <Edit3 size={14} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleOfferStatus(opp)}
                          className="btn-ghost text-xs px-3 py-2"
                        >
                          {opp.status === "Active" ? (
                            <>
                              <ToggleRight size={16} className="text-emerald-400" /> Close
                            </>
                          ) : (
                            <>
                              <ToggleLeft size={16} className="text-white/50" /> Reopen
                            </>
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: Industry Incoming Applications */}
      {tab === "incoming" && isApprovedIndustry && (
        <div className="glass p-6 space-y-4">
          <h3 className="text-base font-semibold text-white">Incoming Team Applications</h3>
          {loading ? (
            <div className="py-10 text-center text-white/50 text-sm">Loading incoming applications...</div>
          ) : incomingApps.length === 0 ? (
            <p className="text-sm text-white/40 text-center py-10">
              No student team applications received yet.
            </p>
          ) : (
            <div className="space-y-3">
              {incomingApps.map((app) => {
                const busy = processingId === app.id;
                return (
                  <div key={app.id} className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-white">{app.teamName}</h4>
                          <span
                            className={`badge text-[11px] ${
                              app.status === "Accepted"
                                ? "bg-green-500/20 text-green-300"
                                : app.status === "Rejected"
                                ? "bg-red-500/20 text-red-300"
                                : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            {app.status === "Pending" && <Clock size={11} className="mr-1" />}
                            {app.status}
                          </span>
                        </div>
                        <p className="text-xs text-white/50 mt-0.5">
                          Offer: <strong className="text-emerald-300">{app.partnershipTitle}</strong> · Lead:{" "}
                          {app.applicantName} ({app.applicantEmail})
                        </p>
                      </div>

                      {app.status === "Pending" && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDecision(app.id, "Accepted")}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-medium inline-flex items-center gap-1 transition disabled:opacity-50"
                          >
                            <CheckCircle2 size={14} /> Accept Team
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDecision(app.id, "Rejected")}
                            className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 text-xs font-medium inline-flex items-center gap-1 transition disabled:opacity-50"
                          >
                            <XCircle size={14} /> Reject
                          </button>
                        </div>
                      )}
                    </div>

                    <p className="text-xs text-white/75 bg-dark-800/70 p-3 rounded-lg border border-white/5">
                      {app.message}
                    </p>

                    {app.status === "Pending" && (
                      <input
                        type="text"
                        className="input py-2 text-xs"
                        placeholder="Optional review feedback to share with the student team..."
                        value={feedbackDraft[app.id] || ""}
                        onChange={(e) =>
                          setFeedbackDraft((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                      />
                    )}
                    {app.feedback && app.status !== "Pending" && (
                      <p className="text-xs text-amber-300 italic">Your Feedback: {app.feedback}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <CreateOpportunityModal
        isOpen={createOpen}
        editingOpportunity={editingOpp}
        onClose={() => {
          setCreateOpen(false);
          setEditingOpp(null);
        }}
        onSaved={() => void loadData()}
      />

      <OpportunityDetailsModal
        opportunity={detailsOpp}
        onClose={() => setDetailsOpp(null)}
        canApply={isStudent}
        isApplied={Boolean(detailsOpp && appliedMap.has(detailsOpp.id))}
        isOwner={Boolean(detailsOpp && user?.id && detailsOpp.industryUserId === user.id)}
        onApply={(opp) => setApplyOpp(opp)}
        onEdit={(opp) => {
          setEditingOpp(opp);
          setCreateOpen(true);
        }}
      />

      <ApplyOpportunityModal
        isOpen={Boolean(applyOpp)}
        onClose={() => setApplyOpp(null)}
        opportunity={applyOpp}
        onApplied={() => void loadData()}
      />
    </DashboardLayout>
  );
}
