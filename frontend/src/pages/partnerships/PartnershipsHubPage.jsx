import { useState, useEffect, useCallback } from "react";
import DashboardLayout from "../../components/layouts/DashboardLayout";
import { useAuth } from "../../context/AuthContext";
import partnershipService from "../../services/partnershipService";
import CreateOpportunityModal from "../../components/partnerships/CreateOpportunityModal";
import ApplyOpportunityModal from "../../components/partnerships/ApplyOpportunityModal";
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
} from "lucide-react";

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

export default function PartnershipsHubPage() {
  const { user } = useAuth();
  const role = user?.role || "student";
  const isIndustry = role === "industry";
  const isStudent = role === "student";
  const isApprovedIndustry = isIndustry && user?.approvalStatus === "approved";

  const [tab, setTab] = useState(isIndustry ? "my-offers" : "explore");
  const [opportunities, setOpportunities] = useState([]);
  const [myOffers, setMyOffers] = useState([]);
  const [incomingApps, setIncomingApps] = useState([]);
  const [myApps, setMyApps] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("Active");

  const [createOpen, setCreateOpen] = useState(false);
  const [applyOpp, setApplyOpp] = useState(null);
  const [processingId, setProcessingId] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (typeFilter) params.type = typeFilter;
      if (categoryFilter) params.category = categoryFilter;
      if (statusFilter) params.status = statusFilter;

      const jobs = [partnershipService.getOpportunities(params)];
      if (isStudent) {
        jobs.push(partnershipService.getMyApplications().catch(() => ({ data: { applications: [] } })));
      }
      if (isApprovedIndustry) {
        jobs.push(partnershipService.getMyOpportunities().catch(() => ({ data: { opportunities: [] } })));
        jobs.push(partnershipService.getMyIncomingApplications().catch(() => ({ data: { applications: [] } })));
      }

      const results = await Promise.all(jobs);
      setOpportunities(results[0]?.data?.opportunities || []);

      if (isStudent) {
        setMyApps(results[1]?.data?.applications || []);
      } else if (isApprovedIndustry) {
        setMyOffers(results[1]?.data?.opportunities || []);
        setIncomingApps(results[2]?.data?.applications || []);
      }
    } catch {
      toast.error("Failed to load industry partnership opportunities.");
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, categoryFilter, statusFilter, isStudent, isApprovedIndustry]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleOfferStatus = async (opp) => {
    const nextStatus = opp.status === "Active" ? "Closed" : "Active";
    try {
      await partnershipService.updateOpportunityStatus(opp.id, nextStatus);
      toast.success(`Offer marked as ${nextStatus}.`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Could not update status.");
    }
  };

  const handleDecision = async (appId, decision) => {
    setProcessingId(appId);
    try {
      await partnershipService.updateApplicationStatus(appId, decision);
      toast.success(`Application ${decision.toLowerCase()}!`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Could not process decision.");
    } finally {
      setProcessingId(null);
    }
  };

  const appliedMap = new Map(myApps.map((a) => [a.partnershipId, a]));

  return (
    <DashboardLayout title="Industry Partnerships Hub">
      {/* Header Banner */}
      <div className="glass p-6 mb-6 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-primary-500/10 border-emerald-500/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <HandshakeIcon size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Industry Partnerships & Resource Offers</h2>
              <p className="text-xs text-white/60 mt-0.5">
                Connect student innovation teams with corporate mentorship, seed funding, datasets, lab equipment & pilot sites.
              </p>
            </div>
          </div>

          {isIndustry && (
            <button
              type="button"
              disabled={!isApprovedIndustry}
              onClick={() => setCreateOpen(true)}
              className="btn-primary text-sm bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/20 shrink-0"
              title={!isApprovedIndustry ? "Account approval required to publish offers" : ""}
            >
              <Plus size={16} /> Publish Resource Offer
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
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
          Browse Active Offers ({opportunities.length})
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

      {/* TAB: Explore Offers */}
      {tab === "explore" && (
        <div className="space-y-6">
          {/* Filters Bar */}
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
            <div className="glass p-12 text-center text-white/50 text-sm">Loading partnership opportunities...</div>
          ) : opportunities.length === 0 ? (
            <div className="glass p-12 text-center text-white/40 text-sm">
              No partnership opportunities match your current filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {opportunities.map((opp) => {
                const existingApp = appliedMap.get(opp.id);
                const isFull = (opp.acceptedTeamsCount || 0) >= (opp.maxTeams || 1);
                const isClosed = opp.status !== "Active";
                return (
                  <div
                    key={opp.id}
                    className="glass p-5 flex flex-col justify-between border border-white/10 hover:border-emerald-500/30 transition"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="badge bg-emerald-500/20 text-emerald-300 text-[11px]">
                          {opp.type}
                        </span>
                        <span
                          className={`badge text-[11px] ${
                            opp.status === "Active"
                              ? "bg-cyan-500/20 text-cyan-300"
                              : "bg-white/10 text-white/50"
                          }`}
                        >
                          {opp.status}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-white leading-snug">{opp.title}</h3>
                        <p className="text-xs text-primary-300 flex items-center gap-1.5 mt-1">
                          <Building2 size={13} /> {opp.organizationName}
                          {opp.district && (
                            <span className="text-white/50 flex items-center gap-1 ml-2">
                              <MapPin size={12} /> {opp.district}
                            </span>
                          )}
                        </p>
                      </div>

                      <p className="text-xs text-white/60 line-clamp-3 leading-relaxed">
                        {opp.description}
                      </p>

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

                    <div className="pt-4 mt-4 border-t border-white/10 flex items-center justify-between gap-2">
                      <div className="text-xs text-white/50">
                        <span className="inline-flex items-center gap-1">
                          <Users size={13} /> <strong className="text-white">{opp.acceptedTeamsCount || 0}</strong>/{opp.maxTeams} Teams
                        </span>
                        {opp.deadline && (
                          <span className="block text-[10px] text-white/40 mt-0.5 flex items-center gap-1">
                            <Calendar size={10} /> Due {opp.deadline}
                          </span>
                        )}
                      </div>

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
                            className="btn-primary text-xs px-3.5 py-2 bg-violet-600 hover:bg-violet-500"
                          >
                            <Send size={13} /> Apply Team
                          </button>
                        )
                      )}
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
          {myApps.length === 0 ? (
            <p className="text-sm text-white/40 text-center py-10">
              You have not applied to any industry offers yet. Switch to &ldquo;Browse Active Offers&rdquo; to pitch your team!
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
              onClick={() => setCreateOpen(true)}
              className="btn-primary text-xs px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500"
            >
              <Plus size={14} /> New Offer
            </button>
          </div>
          {myOffers.length === 0 ? (
            <p className="text-sm text-white/40 text-center py-10">
              No offers published yet. Create your first mentorship or funding offer!
            </p>
          ) : (
            <div className="space-y-3">
              {myOffers.map((opp) => (
                <div
                  key={opp.id}
                  className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4"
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
                      <span className="text-xs text-white/50">
                        Quota: <strong className="text-white">{opp.acceptedTeamsCount || 0}</strong>/{opp.maxTeams} Teams
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-white">{opp.title}</h4>
                    <p className="text-xs text-white/60 line-clamp-2">{opp.description}</p>
                    {opp.moderationNote && (
                      <p className="text-[11px] text-amber-300">Admin Note: {opp.moderationNote}</p>
                    )}
                  </div>

                  {opp.status !== "Suspended" && (
                    <button
                      type="button"
                      onClick={() => handleToggleOfferStatus(opp)}
                      className="btn-ghost text-xs px-3 py-2 shrink-0"
                    >
                      {opp.status === "Active" ? (
                        <>
                          <ToggleRight size={16} className="text-emerald-400" /> Close Offer
                        </>
                      ) : (
                        <>
                          <ToggleLeft size={16} className="text-white/50" /> Reopen Offer
                        </>
                      )}
                    </button>
                  )}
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
          {incomingApps.length === 0 ? (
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
                            onClick={() => handleDecision(app.id, "Accepted")}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-medium inline-flex items-center gap-1 transition disabled:opacity-50"
                          >
                            <CheckCircle2 size={14} /> Accept Team
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDecision(app.id, "Rejected")}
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
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <CreateOpportunityModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => loadData()}
      />
      <ApplyOpportunityModal
        isOpen={Boolean(applyOpp)}
        onClose={() => setApplyOpp(null)}
        opportunity={applyOpp}
        onApplied={() => loadData()}
      />
    </DashboardLayout>
  );
}
