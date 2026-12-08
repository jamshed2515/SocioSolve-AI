import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardLayout from "../../components/layouts/DashboardLayout";
import authService, { firebaseErrorMessage } from "../../services/authService";
import challengeService from "../../services/challengeService";
import analyticsService from "../../modules/industry-admin/services/analyticsService";
import StatCard from "../../modules/industry-admin/components/StatCard";
import { getApiErrorMessage } from "../../modules/industry-admin/types";
import toast from "react-hot-toast";
import {
  Shield,
  Users,
  AlertTriangle,
  CheckCircle2,
  Check,
  X,
  RefreshCw,
  Building2,
  ArrowRight,
  BarChart3,
  HandshakeIcon,
  ClipboardList,
  Award,
  Download,
} from "lucide-react";

const ROLE_COLORS = {
  citizen: "bg-blue-500",
  student: "bg-violet-500",
  university: "bg-amber-500",
  industry: "bg-emerald-500",
  admin: "bg-rose-500",
};

export default function AdminDashboard() {
  const navigate = useNavigate();

  const [pendingUsers, setPendingUsers] = useState([]);
  const [loadingPending, setLoadingPending] = useState(true);
  const [pendingError, setPendingError] = useState("");
  const [actionId, setActionId] = useState(null);

  const [pendingChallenges, setPendingChallenges] = useState([]);
  const [loadingChallenges, setLoadingChallenges] = useState(true);
  const [challengesError, setChallengesError] = useState("");

  const [analytics, setAnalytics] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);
  const [analyticsError, setAnalyticsError] = useState("");
  const [exporting, setExporting] = useState(false);

  const fetchPending = useCallback(async () => {
    setLoadingPending(true);
    setPendingError("");
    try {
      const { data } = await authService.getPendingUsers();
      setPendingUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setPendingError(firebaseErrorMessage(err));
    } finally {
      setLoadingPending(false);
    }
  }, []);

  const fetchPendingChallenges = useCallback(async () => {
    setLoadingChallenges(true);
    setChallengesError("");
    try {
      const res = await challengeService.getChallenges({ status: "submitted", limit: 20 });
      setPendingChallenges(res.challenges || []);
    } catch (err) {
      setChallengesError(getApiErrorMessage(err, "Failed to load submitted challenges."));
    } finally {
      setLoadingChallenges(false);
    }
  }, []);

  const fetchAnalytics = useCallback(async () => {
    setLoadingAnalytics(true);
    setAnalyticsError("");
    try {
      const data = await analyticsService.getOverview();
      setAnalytics(data);
    } catch (err) {
      setAnalyticsError(getApiErrorMessage(err, "Failed to load platform analytics overview."));
    } finally {
      setLoadingAnalytics(false);
    }
  }, []);

  const handleRefreshAll = () => {
    fetchPending();
    fetchPendingChallenges();
    fetchAnalytics();
  };

  useEffect(() => {
    fetchPendingChallenges();
    fetchAnalytics();
  }, [fetchPendingChallenges, fetchAnalytics]);

  useEffect(() => {
    const cancelled = { current: false };
    authService
      .getPendingUsers()
      .then(({ data }) => {
        if (!cancelled.current) {
          setPendingUsers(Array.isArray(data) ? data : []);
          setPendingError("");
        }
      })
      .catch((err) => {
        if (!cancelled.current) setPendingError(firebaseErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled.current) setLoadingPending(false);
      });
    return () => {
      cancelled.current = true;
    };
  }, []);

  const handleDecision = async (userId, approve, userName) => {
    setActionId(userId);
    try {
      await authService.setUserApproval(userId, approve);
      setPendingUsers((prev) => prev.filter((u) => u.id !== userId));
      toast.success(
        approve
          ? `Approved ${userName || "account"}!`
          : `Rejected ${userName || "account"}.`
      );
      fetchAnalytics();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setActionId(null);
    }
  };

  const handleQuickExport = async (type) => {
    setExporting(true);
    try {
      if (type === "csv") {
        await analyticsService.exportCsv();
        toast.success("Analytics CSV exported.");
      } else {
        await analyticsService.exportPdf();
        toast.success("Analytics PDF downloaded.");
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, `Failed to export ${type.toUpperCase()} report`));
    } finally {
      setExporting(false);
    }
  };

  const kpis = analytics?.kpis || {};
  const impactSummary = analytics?.impactSummary || {};
  const roleDistribution = analytics?.usersByRole || [];

  const isRefreshing = loadingPending || loadingChallenges || loadingAnalytics;

  return (
    <DashboardLayout title="Admin Dashboard">
      {/* Welcome banner */}
      <div className="glass p-6 mb-6 bg-gradient-to-r from-rose-500/10 to-pink-500/10 border-rose-500/20">
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-500/20 flex items-center justify-center shrink-0">
            <Shield className="text-rose-400" size={24} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Admin Control Panel</h2>
            <p className="text-white/55 text-sm">
              Monitor users, organizations, pending verifications, partnerships, applications, and live impact analytics.
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2.5">
            <Link to="/analytics" className="btn-ghost text-xs px-3.5 py-2.5">
              <BarChart3 size={15} /> Impact Analytics
            </Link>
            <Link to="/admin/governance" className="btn-ghost text-xs px-3.5 py-2.5">
              <Shield size={15} /> Governance Console
            </Link>
            <button
              id="admin-refresh-btn"
              type="button"
              onClick={handleRefreshAll}
              disabled={isRefreshing}
              className="btn-primary text-sm"
            >
              <RefreshCw size={16} className={isRefreshing ? "animate-spin" : ""} /> Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Error banner for analytics */}
      {analyticsError && (
        <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-3 text-sm text-red-300">
          <span>{analyticsError}</span>
          <button type="button" onClick={fetchAnalytics} className="btn-ghost text-xs px-3 py-1.5">
            Retry
          </button>
        </div>
      )}

      {/* Comprehensive KPI Cards: Users, Organizations, Pending Verifications, Partnerships, Applications, Impact */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-5">
        <StatCard
          label="Total Users"
          value={loadingAnalytics ? "..." : (kpis.totalUsers ?? 0)}
          subtitle={`${kpis.verifiedUsers ?? 0} approved accounts`}
          icon={Users}
          colorClass="text-primary-400"
          bgClass="bg-primary-500/10"
          onClick={() => navigate("/admin/governance")}
        />
        <StatCard
          label="Organizations"
          value={loadingAnalytics ? "..." : (kpis.totalOrganizations ?? 0)}
          subtitle={`${impactSummary.verifiedOrganizations ?? 0} verified partners`}
          icon={Building2}
          colorClass="text-cyan-400"
          bgClass="bg-cyan-500/10"
          onClick={() => navigate("/organizations")}
        />
        <StatCard
          label="Pending Verifications"
          value={loadingPending ? "..." : pendingUsers.length}
          subtitle={`${kpis.pendingApprovals ?? pendingUsers.length} platform queue`}
          icon={AlertTriangle}
          colorClass="text-amber-400"
          bgClass="bg-amber-500/10"
          onClick={() => navigate("/admin/governance")}
        />
        <StatCard
          label="Partnerships"
          value={loadingAnalytics ? "..." : (kpis.totalPartnerships ?? 0)}
          subtitle={`${kpis.activePartnerships ?? 0} active offers`}
          icon={HandshakeIcon}
          colorClass="text-emerald-400"
          bgClass="bg-emerald-500/10"
          onClick={() => navigate("/partnerships")}
        />
        <StatCard
          label="Applications"
          value={loadingAnalytics ? "..." : (kpis.totalApplications ?? 0)}
          subtitle={`${kpis.acceptedPartnershipTeams ?? 0} teams accepted`}
          icon={ClipboardList}
          colorClass="text-violet-400"
          bgClass="bg-violet-500/10"
          onClick={() => navigate("/partnerships")}
        />
        <StatCard
          label="Impact Records"
          value={loadingAnalytics ? "..." : (impactSummary.totalImpactRecords ?? 0)}
          subtitle={`${impactSummary.patentsFiled ?? 0} IP · ${impactSummary.pilotsDeployed ?? 0} pilots`}
          icon={Award}
          colorClass="text-rose-400"
          bgClass="bg-rose-500/10"
          onClick={() => navigate("/analytics")}
        />
      </div>

      {/* Quick Module 6 Shortcuts */}
      <div className="glass p-3.5 mb-6 flex flex-wrap items-center justify-between gap-2 border border-white/10">
        <span className="text-xs font-medium text-white/60 px-1">
          Module 6 Governance &amp; Reporting Workspace:
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/organizations" className="btn-ghost text-xs px-3 py-1.5">
            <Building2 size={13} className="text-cyan-400" /> Organization Directory
          </Link>
          <Link to="/partnerships" className="btn-ghost text-xs px-3 py-1.5">
            <HandshakeIcon size={13} className="text-emerald-400" /> Partnerships Hub
          </Link>
          <Link to="/admin/governance" className="btn-ghost text-xs px-3 py-1.5">
            <Shield size={13} className="text-rose-400" /> Governance Console
          </Link>
          <Link to="/analytics" className="btn-ghost text-xs px-3 py-1.5">
            <BarChart3 size={13} className="text-primary-400" /> Analytics &amp; Exports
          </Link>
        </div>
      </div>

      {/* Role Distribution & Impact Analytics Snapshot */}
      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        {/* Role distribution */}
        <div className="glass p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">Users by Role</h3>
              <p className="text-xs text-white/45 mt-0.5">Live registered accounts across platform personas</p>
            </div>
            <Link to="/admin/governance" className="text-xs text-primary-400 hover:underline">
              Manage All Users →
            </Link>
          </div>
          {loadingAnalytics ? (
            <div className="py-10 text-center text-white/40 text-xs">Loading user distribution...</div>
          ) : roleDistribution.length === 0 ? (
            <p className="text-xs text-white/40 py-8 text-center">No registered users found yet.</p>
          ) : (
            <div className="space-y-4">
              {roleDistribution.map((r) => (
                <div key={r.label}>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="text-white/70 capitalize">{r.label}</span>
                    <span className="text-white font-medium">
                      {r.count} <span className="text-white/40 font-normal">({r.percentage}%)</span>
                    </span>
                  </div>
                  <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${ROLE_COLORS[r.label] || "bg-primary-500"} rounded-full`}
                      style={{ width: `${Math.max(4, r.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Impact Analytics & Grants Overview */}
        <div className="glass p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-semibold text-white">Impact Analytics Snapshot</h3>
                <p className="text-xs text-white/45 mt-0.5">Real-time civic resolution, IP, and CSR funding metrics</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => handleQuickExport("csv")}
                  className="btn-ghost text-xs px-2.5 py-1.5"
                >
                  <Download size={13} /> CSV
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => handleQuickExport("pdf")}
                  className="btn-ghost text-xs px-2.5 py-1.5"
                >
                  <Download size={13} /> PDF
                </button>
              </div>
            </div>

            {loadingAnalytics ? (
              <div className="py-10 text-center text-white/40 text-xs">Loading analytics metrics...</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <p className="text-lg font-bold text-white">{kpis.resolutionRatePct ?? 0}%</p>
                  <p className="text-[11px] text-white/55">Resolution Rate</p>
                  <p className="text-[10px] text-white/40 mt-0.5">
                    {kpis.resolvedChallenges ?? 0}/{kpis.totalChallenges ?? 0} challenges
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <p className="text-lg font-bold text-emerald-300">
                    ₹{(kpis.totalPledgedGrantInr ?? 0).toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11px] text-white/55">CSR Grants Pledged</p>
                  <p className="text-[10px] text-white/40 mt-0.5">{kpis.activePartnerships ?? 0} active offers</p>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <p className="text-lg font-bold text-cyan-300">{impactSummary.patentsFiled ?? 0}</p>
                  <p className="text-[11px] text-white/55">Patents / IP</p>
                  <p className="text-[10px] text-white/40 mt-0.5">Verified IP records</p>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <p className="text-lg font-bold text-violet-300">{impactSummary.startupsIncubated ?? 0}</p>
                  <p className="text-[11px] text-white/55">Startups Incubated</p>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <p className="text-lg font-bold text-amber-300">{impactSummary.pilotsDeployed ?? 0}</p>
                  <p className="text-[11px] text-white/55">Field Pilots</p>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <p className="text-lg font-bold text-white">
                    {(impactSummary.estimatedBeneficiaries ?? 0).toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11px] text-white/55">Beneficiaries</p>
                </div>
              </div>
            )}
          </div>

          <Link
            to="/analytics"
            className="text-xs text-primary-400 hover:underline inline-flex items-center gap-1 mt-4 pt-3 border-t border-white/10"
          >
            Open Full District &amp; Sector Analytics Dashboard <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* Live Pending Verification Requests */}
      <div className="glass p-6 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-semibold text-white">Pending Verification Requests</h3>
            <p className="text-xs text-white/45 mt-0.5">
              University &amp; Industry partner registrations awaiting administrator approval
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="badge bg-amber-500/20 text-amber-300">
              {pendingUsers.length} pending
            </span>
            <Link to="/admin/governance" className="text-xs text-primary-400 hover:underline">
              Verify Orgs &amp; Moderate Offers →
            </Link>
          </div>
        </div>

        {loadingPending ? (
          <div className="flex items-center justify-center py-10">
            <div className="w-7 h-7 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : pendingError ? (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300 flex items-center justify-between gap-3">
            <span>{pendingError}</span>
            <button type="button" onClick={fetchPending} className="btn-ghost text-xs px-3 py-1.5">
              Retry
            </button>
          </div>
        ) : pendingUsers.length === 0 ? (
          <div className="text-center py-10 text-white/40 text-sm">
            <CheckCircle2 className="mx-auto mb-2 text-emerald-400/70" size={28} />
            No pending account verification requests right now.
          </div>
        ) : (
          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            {pendingUsers.map((u) => {
              const busy = actionId === u.id;
              return (
                <div
                  key={u.id}
                  data-pending-user-id={u.id}
                  className="p-3.5 rounded-xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-amber-500/20 flex items-center justify-center text-xs font-bold text-amber-300 shrink-0">
                      <Building2 size={16} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{u.name}</p>
                      <p className="text-xs text-white/50 truncate">{u.email}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="badge bg-amber-500/20 text-amber-300 capitalize text-[10px]">
                          {u.role}
                        </span>
                        {u.organization?.name && (
                          <span className="text-xs text-white/60 truncate">
                            · {u.organization.name}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision(u.id, true, u.name)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-medium flex items-center gap-1 transition disabled:opacity-50"
                    >
                      <Check size={14} /> Approve
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision(u.id, false, u.name)}
                      className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 text-xs font-medium flex items-center gap-1 transition disabled:opacity-50"
                    >
                      <X size={14} /> Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Submitted Community Challenges Awaiting Review */}
      <div className="glass p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-semibold text-white">Submitted Challenges Awaiting Review</h3>
            <p className="text-xs text-white/40 mt-0.5">Citizen submissions awaiting administrative moderation &amp; publishing</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="badge bg-blue-500/20 text-blue-300">
              {pendingChallenges.length} submitted
            </span>
            <Link
              to="/challenges?status=submitted"
              className="text-xs text-primary-400 hover:text-primary-300 font-medium inline-flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        {loadingChallenges ? (
          <div className="flex items-center justify-center py-10">
            <div className="w-7 h-7 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : challengesError ? (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300 flex items-center justify-between gap-3">
            <span>{challengesError}</span>
            <button type="button" onClick={fetchPendingChallenges} className="btn-ghost text-xs px-3 py-1.5">
              Retry
            </button>
          </div>
        ) : pendingChallenges.length === 0 ? (
          <div className="text-center py-10 text-white/40 text-sm">
            <CheckCircle2 className="mx-auto mb-2 text-emerald-400/70" size={28} />
            No submitted challenges awaiting review right now.
          </div>
        ) : (
          <div className="space-y-3">
            {pendingChallenges.map((ch) => (
              <div
                key={ch.id}
                className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-white/20 transition"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-primary-300 bg-primary-500/10 px-2.5 py-0.5 rounded-full border border-primary-500/20">
                      {ch.category}
                    </span>
                    <span className="badge bg-blue-500/20 text-blue-300 border border-blue-500/30">
                      Submitted
                    </span>
                    {ch.challengeCode && (
                      <span className="font-mono text-white/40 text-[11px]">{ch.challengeCode}</span>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold text-white">{ch.title}</h4>
                  <p className="text-xs text-white/50 line-clamp-1">{ch.description}</p>
                  <p className="text-[11px] text-white/40">
                    Reported by <strong className="text-white/70">{ch.authorName || "Citizen"}</strong> • {ch.location} • Created {new Date(ch.createdAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
                  <Link
                    to={`/challenges/${ch.id}`}
                    className="btn-primary text-xs py-2 px-3.5 inline-flex items-center gap-1.5 font-semibold"
                  >
                    <span>Review &amp; Publish</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
