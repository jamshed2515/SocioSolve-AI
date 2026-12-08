import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import DashboardLayout from "../../components/layouts/DashboardLayout";
import { useAuth } from "../../context/AuthContext";
import proposalService from "../../services/proposalService";
import challengeService from "../../services/challengeService";
import partnershipService from "../../modules/industry-admin/services/partnershipService";
import organizationService from "../../modules/industry-admin/services/organizationService";
import StatCard from "../../modules/industry-admin/components/StatCard";
import CreateOpportunityModal from "../../modules/industry-admin/components/CreateOpportunityModal";
import OpportunityDetailsModal from "../../modules/industry-admin/components/OpportunityDetailsModal";
import OrganizationDetailsModal from "../../modules/industry-admin/components/OrganizationDetailsModal";
import { getApiErrorMessage } from "../../modules/industry-admin/types";
import {
  Briefcase,
  HandshakeIcon,
  UserCheck,
  Clock,
  XCircle,
  ClipboardCheck,
  Sparkles,
  Users,
  Plus,
  BarChart3,
  Building2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  MapPin,
  Globe,
  Mail,
  DollarSign,
  Edit3,
  Eye,
  Check,
  X,
} from "lucide-react";

const STATUS_BADGE = {
  Active: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
  Allocated: "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30",
  Closed: "bg-white/10 text-white/60 border border-white/15",
  Suspended: "bg-red-500/20 text-red-300 border border-red-500/30",
};

const APP_BADGE = {
  Pending: "bg-amber-500/20 text-amber-300 border border-amber-500/30",
  Accepted: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
  Rejected: "bg-red-500/20 text-red-300 border border-red-500/30",
};

export default function IndustryDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const isPending = user?.approvalStatus === "pending";
  const isRejected = user?.approvalStatus === "rejected";
  const isApproved = user?.approvalStatus === "approved";

  const [orgProfile, setOrgProfile] = useState(null);
  const [proposals, setProposals] = useState([]);
  const [challengesCount, setChallengesCount] = useState(0);
  const [myOffers, setMyOffers] = useState([]);
  const [incomingApps, setIncomingApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState(null);
  const [selectedOffer, setSelectedOffer] = useState(null);
  const [selectedOrg, setSelectedOrg] = useState(null);

  const loadIndustryData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const queuePromise = proposalService.getReviewQueue
        ? proposalService.getReviewQueue({ limit: 4 })
        : Promise.resolve({ items: [] });

      const [queueRes, challRes, orgRes, offersRes, appsRes] = await Promise.allSettled([
        queuePromise,
        challengeService.getChallenges({ limit: 1 }),
        organizationService.getMyOrganization(),
        isApproved ? partnershipService.getMyOpportunities() : Promise.resolve(null),
        isApproved ? partnershipService.getMyIncomingApplications() : Promise.resolve(null),
      ]);

      const errors = [];

      if (queueRes.status === "fulfilled" && queueRes.value) {
        setProposals(queueRes.value.items || queueRes.value.proposals || []);
      }

      if (challRes.status === "fulfilled" && challRes.value) {
        setChallengesCount(challRes.value.pagination?.total ?? 0);
      }

      if (orgRes.status === "fulfilled") {
        setOrgProfile(orgRes.value || null);
      } else {
        errors.push(getApiErrorMessage(orgRes.reason, "Failed to load organization profile"));
      }

      if (isApproved) {
        if (offersRes.status === "fulfilled" && offersRes.value?.data) {
          setMyOffers(offersRes.value.data.opportunities || []);
        } else if (offersRes.status === "rejected") {
          errors.push(getApiErrorMessage(offersRes.reason, "Failed to load published opportunities"));
        }

        if (appsRes.status === "fulfilled" && appsRes.value?.data) {
          setIncomingApps(appsRes.value.data.applications || []);
        } else if (appsRes.status === "rejected") {
          errors.push(getApiErrorMessage(appsRes.reason, "Failed to load incoming applications"));
        }
      } else {
        setMyOffers([]);
        setIncomingApps([]);
      }

      if (errors.length > 0) {
        setError(errors[0]);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load industry dashboard data."));
    } finally {
      setLoading(false);
    }
  }, [isApproved]);

  useEffect(() => {
    loadIndustryData();
  }, [loadIndustryData]);

  const handleApplicationDecision = async (applicationId, nextStatus) => {
    setBusyId(applicationId);
    try {
      await partnershipService.updateApplicationStatus(applicationId, nextStatus, null);
      toast.success(
        nextStatus === "Accepted"
          ? "Team application accepted."
          : "Team application rejected."
      );
      await loadIndustryData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, `Failed to mark application as ${nextStatus}`));
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleOpportunityStatus = async (offer) => {
    const nextStatus = offer.status === "Closed" ? "Active" : "Closed";
    setBusyId(offer.id);
    try {
      await partnershipService.updateOpportunityStatus(offer.id, nextStatus);
      toast.success(`Opportunity marked as ${nextStatus}.`);
      await loadIndustryData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to update opportunity status"));
    } finally {
      setBusyId(null);
    }
  };

  const activeOffersCount = myOffers.filter((o) => o.status === "Active").length;
  const pendingApps = incomingApps.filter((a) => a.status === "Pending");
  const acceptedApps = incomingApps.filter((a) => a.status === "Accepted");
  const totalAcceptedTeams = myOffers.reduce((sum, o) => sum + (o.acceptedTeamsCount || 0), 0);
  const totalTeamCapacity = myOffers.reduce((sum, o) => sum + (o.maxTeams || 0), 0);
  const totalPledgedGrant = myOffers.reduce((sum, o) => sum + (o.grantAmount || 0), 0);

  return (
    <DashboardLayout title="Industry Partner Hub">
      {/* Pending Banner */}
      {isPending && (
        <div
          id="approval-pending-banner"
          className="mb-6 p-4 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-start gap-3"
        >
          <Clock className="text-amber-400 shrink-0 mt-0.5" size={20} />
          <div>
            <p className="text-sm font-semibold text-amber-200">Account Pending Admin Approval</p>
            <p className="text-xs text-amber-200/80 mt-0.5">
              Your industry partner account is awaiting administrator review. Protected partner actions remain restricted until approval is granted.
            </p>
          </div>
        </div>
      )}

      {/* Rejected Banner */}
      {isRejected && (
        <div
          id="approval-rejected-banner"
          className="mb-6 p-4 rounded-xl bg-red-500/15 border border-red-500/30 flex items-start gap-3"
        >
          <XCircle className="text-red-400 shrink-0 mt-0.5" size={20} />
          <div>
            <p className="text-sm font-semibold text-red-200">Account Approval Rejected</p>
            <p className="text-xs text-red-200/80 mt-0.5">
              Your industry partner application was not approved. Please contact an administrator for assistance.
            </p>
          </div>
        </div>
      )}

      {/* Welcome Banner */}
      <div className="glass p-6 sm:p-8 mb-6 bg-gradient-to-r from-emerald-600/15 via-teal-500/10 to-primary-500/10 border-emerald-500/25 relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/10">
              <Briefcase className="text-emerald-400" size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="badge bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold uppercase tracking-wider">
                  Industry &amp; CSR Partner
                </span>
                {orgProfile?.name && (
                  <span className="text-xs text-white/60 truncate">{orgProfile.name}</span>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
                Industry Innovation Hub
              </h2>
              <p className="text-white/60 text-sm mt-1 max-w-2xl leading-relaxed">
                Manage your organization profile, publish grants and mentorship offers, review incoming team applications, and sponsor civic innovation teams.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            {isApproved && (
              <button
                type="button"
                onClick={() => {
                  setEditingOffer(null);
                  setModalOpen(true);
                }}
                className="btn-primary text-sm bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/20 flex items-center gap-1.5 px-4 py-2.5"
              >
                <Plus size={16} /> Publish Offer
              </button>
            )}
            <Link to="/partnerships" className="btn-ghost text-sm flex items-center gap-1.5 px-4 py-2.5">
              <HandshakeIcon size={16} /> Partnerships Hub
            </Link>
            <Link
              to="/proposals/review-queue"
              id="industry-review-queue-btn"
              className="btn-ghost text-sm flex items-center gap-1.5 px-4 py-2.5"
            >
              <ClipboardCheck size={16} /> Review Solutions
            </Link>
            <button
              type="button"
              onClick={loadIndustryData}
              disabled={loading}
              className="btn-ghost text-sm flex items-center gap-1.5 px-3.5 py-2.5"
              title="Refresh dashboard"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Error alert */}
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex flex-wrap items-center justify-between gap-3 text-sm text-red-300">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={loadIndustryData} className="btn-ghost text-xs px-3 py-1.5">
            Retry
          </button>
        </div>
      )}

      {/* Partnership Statistics KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Published Offers"
          value={loading ? "..." : myOffers.length}
          subtitle={`${activeOffersCount} active · ${myOffers.length - activeOffersCount} closed/allocated`}
          icon={Briefcase}
          colorClass="text-emerald-400"
          bgClass="bg-emerald-500/10"
          onClick={() => navigate("/partnerships")}
        />
        <StatCard
          label="Incoming Applications"
          value={loading ? "..." : incomingApps.length}
          subtitle={`${pendingApps.length} pending review`}
          icon={HandshakeIcon}
          colorClass="text-amber-400"
          bgClass="bg-amber-500/10"
          onClick={() => navigate("/partnerships")}
        />
        <StatCard
          label="Accepted Teams"
          value={loading ? "..." : totalAcceptedTeams}
          subtitle={totalTeamCapacity > 0 ? `${totalAcceptedTeams} of ${totalTeamCapacity} total slots filled` : "No active capacity yet"}
          icon={UserCheck}
          colorClass="text-cyan-400"
          bgClass="bg-cyan-500/10"
          onClick={() => navigate("/partnerships")}
        />
        <StatCard
          label="Committed Grants"
          value={loading ? "..." : `₹${totalPledgedGrant.toLocaleString("en-IN")}`}
          subtitle={`${challengesCount} civic challenges live`}
          icon={DollarSign}
          colorClass="text-primary-400"
          bgClass="bg-primary-500/10"
          onClick={() => navigate("/analytics")}
        />
      </div>

      {/* Organization Profile + Partnership Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="lg:col-span-2 glass p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <Building2 size={19} className="text-cyan-400" />
              <div>
                <h3 className="text-base font-semibold text-white">Organization Profile</h3>
                <p className="text-xs text-white/45">Public partner listing visible across the SocioSolve directory</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {orgProfile && (
                <button
                  type="button"
                  onClick={() => setSelectedOrg(orgProfile)}
                  className="btn-ghost text-xs px-3 py-1.5"
                >
                  <Eye size={13} /> Preview Card
                </button>
              )}
              <Link to="/organizations" className="btn-ghost text-xs px-3 py-1.5 text-cyan-300 border-cyan-500/30">
                {orgProfile ? "Edit in Directory" : "Create Profile"}
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="py-8 text-center text-white/40 text-sm">Loading organization profile...</div>
          ) : !orgProfile ? (
            <div className="p-5 rounded-xl bg-white/5 border border-white/10 text-center space-y-2">
              <Building2 size={28} className="mx-auto text-white/30" />
              <p className="text-sm font-medium text-white">No organization profile registered yet</p>
              <p className="text-xs text-white/50 max-w-md mx-auto">
                Register your organization details, focus domains, and mentoring capabilities so universities and student teams can discover your partner offerings.
              </p>
              <div className="pt-2">
                <Link to="/organizations" className="btn-primary text-xs px-4 py-2 inline-flex">
                  Register Organization Profile
                </Link>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-bold text-white">{orgProfile.name}</h4>
                  <span className="badge bg-cyan-500/20 text-cyan-300 text-[11px]">{orgProfile.orgType}</span>
                  {orgProfile.isVerified ? (
                    <span className="badge bg-emerald-500/20 text-emerald-300 text-[11px] gap-1">
                      <CheckCircle2 size={11} /> Verified Partner
                    </span>
                  ) : (
                    <span className="badge bg-amber-500/20 text-amber-300 text-[11px]">Pending Verification</span>
                  )}
                  {orgProfile.isSuspended && (
                    <span className="badge bg-red-500/20 text-red-300 text-[11px]">Suspended</span>
                  )}
                </div>
                <span className="text-xs text-emerald-300 font-semibold">
                  {orgProfile.activeOffersCount ?? activeOffersCount} active offers
                </span>
              </div>

              {orgProfile.description && (
                <p className="text-xs text-white/65 leading-relaxed">{orgProfile.description}</p>
              )}

              <div className="flex flex-wrap items-center gap-4 text-xs text-white/55">
                <span className="inline-flex items-center gap-1">
                  <MapPin size={13} className="text-cyan-400" /> {orgProfile.district}
                </span>
                {orgProfile.contactEmail && (
                  <span className="inline-flex items-center gap-1">
                    <Mail size={13} className="text-cyan-400" /> {orgProfile.contactEmail}
                  </span>
                )}
                {orgProfile.website && (
                  <a
                    href={orgProfile.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-primary-300 hover:underline"
                  >
                    <Globe size={13} /> {orgProfile.website}
                  </a>
                )}
              </div>

              {(orgProfile.domains?.length > 0 || orgProfile.capabilities?.length > 0) && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {orgProfile.domains?.map((d) => (
                    <span key={d} className="px-2 py-0.5 rounded-full bg-white/10 text-[11px] text-white/75">
                      {d}
                    </span>
                  ))}
                  {orgProfile.capabilities?.map((c) => (
                    <span key={c} className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-[11px] text-emerald-300">
                      {c}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Partnership Statistics Summary Card */}
        <div className="glass p-6 bg-gradient-to-b from-dark-800 to-dark-800/80 flex flex-col justify-between">
          <div>
            <h4 className="text-xs font-bold text-white/70 uppercase tracking-wider mb-4">
              Partnership Statistics
            </h4>
            <div className="space-y-3 text-xs text-white/70">
              <div className="flex items-center justify-between">
                <span>Published Opportunities</span>
                <span className="text-white font-semibold">{myOffers.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Active Open Offers</span>
                <span className="text-emerald-300 font-semibold">{activeOffersCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Applications Received</span>
                <span className="text-white font-semibold">{incomingApps.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Pending Review</span>
                <span className="text-amber-300 font-semibold">{pendingApps.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Accepted Student Teams</span>
                <span className="text-cyan-300 font-semibold">{acceptedApps.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Total Pledged Grants</span>
                <span className="text-white font-semibold">₹{totalPledgedGrant.toLocaleString("en-IN")}</span>
              </div>
              {totalTeamCapacity > 0 && (
                <div className="pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-[11px] mb-1.5">
                    <span className="text-white/55">Slot Utilization</span>
                    <span className="text-emerald-300 font-semibold">
                      {Math.round((totalAcceptedTeams / totalTeamCapacity) * 100)}% ({totalAcceptedTeams}/{totalTeamCapacity})
                    </span>
                  </div>
                  <div className="h-2 bg-dark-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.round((totalAcceptedTeams / totalTeamCapacity) * 100))}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
          <Link
            to="/partnerships"
            className="block text-center text-xs text-emerald-400 hover:underline pt-3 mt-4 border-t border-white/10"
          >
            Open Full Partnerships Hub →
          </Link>
        </div>
      </div>

      {/* Published Opportunities & Incoming Applications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Published Opportunities */}
        <div className="glass p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">Published Opportunities</h3>
              <p className="text-xs text-white/45 mt-0.5">Grants, mentorships, and resource offers created by your organization</p>
            </div>
            {isApproved && (
              <button
                type="button"
                onClick={() => {
                  setEditingOffer(null);
                  setModalOpen(true);
                }}
                className="btn-primary text-xs px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600"
              >
                <Plus size={14} /> New Offer
              </button>
            )}
          </div>

          {loading ? (
            <div className="py-10 text-center text-white/40 text-sm">Loading opportunities...</div>
          ) : !isApproved ? (
            <div className="py-8 text-center text-white/45 text-xs">
              Opportunity management becomes available once your partner account is approved.
            </div>
          ) : myOffers.length === 0 ? (
            <div className="py-8 text-center text-white/45 text-sm space-y-2">
              <Briefcase size={28} className="mx-auto text-white/25" />
              <p>You have not published any partnership opportunities yet.</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[26rem] overflow-y-auto pr-1">
              {myOffers.map((offer) => {
                const capPct = Math.min(
                  100,
                  Math.round(((offer.acceptedTeamsCount || 0) / Math.max(1, offer.maxTeams || 1)) * 100)
                );
                const busy = busyId === offer.id;
                return (
                  <div
                    key={offer.id}
                    className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span className="badge bg-emerald-500/20 text-emerald-300 text-[10px]">
                            {offer.type}
                          </span>
                          <span className={`badge text-[10px] ${STATUS_BADGE[offer.status] || "bg-white/10 text-white/70"}`}>
                            {offer.status}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-white truncate">{offer.title}</h4>
                      </div>
                      <span className="text-xs font-semibold text-white/80 shrink-0">
                        {offer.grantAmount > 0 ? `₹${offer.grantAmount.toLocaleString("en-IN")}` : "Resource / Mentor"}
                      </span>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] text-white/55 mb-1">
                        <span>Accepted Teams Capacity</span>
                        <span className="text-white font-medium">
                          {offer.acceptedTeamsCount}/{offer.maxTeams}
                        </span>
                      </div>
                      <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all"
                          style={{ width: `${capPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedOffer(offer)}
                        className="btn-ghost text-xs px-2.5 py-1"
                      >
                        <Eye size={12} /> View
                      </button>
                      {offer.status !== "Suspended" && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingOffer(offer);
                            setModalOpen(true);
                          }}
                          className="btn-ghost text-xs px-2.5 py-1"
                        >
                          <Edit3 size={12} /> Edit
                        </button>
                      )}
                      {(offer.status === "Active" || offer.status === "Closed") && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleOpportunityStatus(offer)}
                          className="btn-ghost text-xs px-2.5 py-1"
                        >
                          {offer.status === "Closed" ? "Reopen" : "Close Offer"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Incoming Team Applications */}
        <div className="glass p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">Incoming Applications</h3>
              <p className="text-xs text-white/45 mt-0.5">Accept or reject student team requests for your offers</p>
            </div>
            <span className="badge bg-amber-500/20 text-amber-300 text-xs">
              {pendingApps.length} pending
            </span>
          </div>

          {loading ? (
            <div className="py-10 text-center text-white/40 text-sm">Loading applications...</div>
          ) : !isApproved ? (
            <div className="py-8 text-center text-white/45 text-xs">
              Incoming team applications appear here once your partner account is approved.
            </div>
          ) : incomingApps.length === 0 ? (
            <div className="py-8 text-center text-white/45 text-sm space-y-2">
              <HandshakeIcon size={28} className="mx-auto text-white/25" />
              <p>No team applications received yet.</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[26rem] overflow-y-auto pr-1">
              {incomingApps.map((app) => {
                const busy = busyId === app.id;
                return (
                  <div
                    key={app.id}
                    className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{app.teamName}</p>
                        <p className="text-xs text-white/50 truncate">
                          {app.applicantName} ({app.applicantEmail}) · Offer: <span className="text-white/75">{app.partnershipTitle}</span>
                        </p>
                      </div>
                      <span className={`badge text-[10px] shrink-0 ${APP_BADGE[app.status] || "bg-white/10 text-white/70"}`}>
                        {app.status}
                      </span>
                    </div>

                    <p className="text-xs text-white/65 line-clamp-2">{app.message}</p>

                    {app.status === "Pending" && (
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleApplicationDecision(app.id, "Accepted")}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-medium inline-flex items-center gap-1 transition disabled:opacity-50"
                        >
                          <Check size={13} /> Accept
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleApplicationDecision(app.id, "Rejected")}
                          className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 text-xs font-medium inline-flex items-center gap-1 transition disabled:opacity-50"
                        >
                          <X size={13} /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Accepted Teams & Solutions Seeking Sponsorship + Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Accepted Teams & Student Proposals Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Accepted Teams Section */}
          <div className="glass p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <UserCheck size={18} className="text-cyan-400" />
                  Accepted Teams ({acceptedApps.length})
                </h3>
                <p className="text-xs text-white/45 mt-0.5">
                  Student teams actively onboarded across your grants, mentorships, and pilot deployments
                </p>
              </div>
              <Link to="/teams" className="text-xs text-cyan-400 hover:underline">
                View Teams →
              </Link>
            </div>

            {loading ? (
              <div className="py-8 text-center text-white/40 text-sm">Loading accepted teams...</div>
            ) : acceptedApps.length === 0 ? (
              <div className="py-8 text-center text-white/45 text-sm">
                No teams have been accepted onto your opportunities yet.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {acceptedApps.map((app) => (
                  <div
                    key={app.id}
                    className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{app.teamName}</p>
                      <p className="text-xs text-emerald-300 truncate mt-0.5">{app.partnershipTitle}</p>
                      <p className="text-[11px] text-white/50 truncate mt-1">
                        Lead: {app.applicantName} · {app.applicantEmail}
                      </p>
                    </div>
                    <span className="badge bg-emerald-500/20 text-emerald-300 text-[10px] shrink-0">
                      Accepted
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* High-Impact Proposals Seeking Sponsorship */}
          <div className="glass p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Sparkles size={18} className="text-emerald-400" />
                  Solutions Seeking Mentorship &amp; Grant Funding
                </h3>
                <p className="text-xs text-white/50 mt-0.5">
                  Evaluated student innovations available for corporate sponsorship and production scaling
                </p>
              </div>
              <Link
                to="/proposals/review-queue"
                className="text-xs text-emerald-400 hover:text-emerald-300 font-medium inline-flex items-center gap-1"
              >
                Review All ({proposals.length}) →
              </Link>
            </div>

            {loading ? (
              <div className="py-10 text-center text-white/40 text-sm">Loading solutions...</div>
            ) : proposals.length === 0 ? (
              <div className="py-8 text-center text-white/45 text-sm">
                No evaluated student proposals in the review queue right now.
              </div>
            ) : (
              <div className="space-y-3">
                {proposals.map((p) => {
                  const id = p.id || p._id;
                  return (
                    <div
                      key={id}
                      className="p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-emerald-500/30 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="badge text-[11px] bg-emerald-500/20 text-emerald-300">
                            {p.track || "Tech Prototype"}
                          </span>
                          {p.challengeCode && (
                            <span className="text-[11px] text-white/40 font-mono">
                              {p.challengeCode}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-semibold text-white group-hover:text-primary-300 transition truncate">
                          {p.title}
                        </h4>
                        <p className="text-xs text-white/40 mt-0.5 line-clamp-1">
                          {p.executiveSummary || p.summary || "Student proposal available for sponsorship and mentorship."}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <Link
                          to={`/proposals/${id}`}
                          className="btn-ghost text-xs px-3 py-1.5 text-white/70 hover:text-white"
                        >
                          Inspect
                        </Link>
                        <Link
                          to={`/proposals/review-queue?proposalId=${id}`}
                          className="btn-primary text-xs px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/20"
                        >
                          Sponsor
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Quick Actions */}
        <div className="glass p-6 h-fit">
          <h3 className="text-base font-semibold text-white mb-4">Industry Engagement Actions</h3>
          <div className="space-y-3">
            <Link
              to="/proposals/review-queue"
              className="flex items-center gap-3 p-3.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-300 hover:text-white transition group"
            >
              <div className="w-9 h-9 rounded-lg bg-emerald-500/20 flex items-center justify-center shrink-0">
                <ClipboardCheck size={18} className="text-emerald-400 group-hover:scale-110 transition" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Review Innovation Proposals</p>
                <p className="text-[11px] text-white/50">Evaluate prototypes for grants &amp; awards</p>
              </div>
            </Link>

            <Link
              to="/partnerships"
              className="flex items-center gap-3 p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 text-white/80 hover:text-white transition group"
            >
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                <HandshakeIcon size={18} className="text-emerald-400 group-hover:scale-110 transition" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Partnerships &amp; Grants Hub</p>
                <p className="text-[11px] text-white/50">Browse &amp; manage all partner programs</p>
              </div>
            </Link>

            <Link
              to="/teams"
              className="flex items-center gap-3 p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 text-white/80 hover:text-white transition group"
            >
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                <Users size={18} className="text-primary-400 group-hover:scale-110 transition" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Offer Mentorship to Teams</p>
                <p className="text-[11px] text-white/50">Connect engineers with student groups</p>
              </div>
            </Link>

            <Link
              to="/analytics"
              className="flex items-center gap-3 p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 text-white/80 hover:text-white transition group"
            >
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                <BarChart3 size={18} className="text-cyan-400 group-hover:scale-110 transition" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">District &amp; Sector Analytics</p>
                <p className="text-[11px] text-white/50">Track ESG &amp; societal impact KPIs</p>
              </div>
            </Link>

            <Link
              to="/organizations"
              className="flex items-center gap-3 p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 text-white/80 hover:text-white transition group"
            >
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                <Building2 size={18} className="text-amber-400 group-hover:scale-110 transition" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Organization Directory</p>
                <p className="text-[11px] text-white/50">Manage your corporate profile &amp; labs</p>
              </div>
            </Link>
          </div>
        </div>
      </div>

      <CreateOpportunityModal
        isOpen={modalOpen}
        editingOpportunity={editingOffer}
        onClose={() => {
          setModalOpen(false);
          setEditingOffer(null);
        }}
        onSaved={() => loadIndustryData()}
      />

      <OpportunityDetailsModal
        opportunity={selectedOffer}
        onClose={() => setSelectedOffer(null)}
        isOwner={Boolean(isApproved)}
        onEdit={(opp) => {
          setSelectedOffer(null);
          setEditingOffer(opp);
          setModalOpen(true);
        }}
      />

      <OrganizationDetailsModal
        organization={selectedOrg}
        onClose={() => setSelectedOrg(null)}
      />
    </DashboardLayout>
  );
}
