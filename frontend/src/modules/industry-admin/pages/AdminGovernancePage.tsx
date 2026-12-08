import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Shield,
  Users,
  Building2,
  HandshakeIcon,
  Compass,
  Check,
  X,
  UserCheck,
  UserX,
  Ban,
  RotateCcw,
  Search,
  ArrowRight,
  ShieldCheck,
  Eye,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import DashboardLayout from "../../../components/layouts/DashboardLayout";
import challengeService from "../../../services/challengeService";
import adminGovernanceService from "../services/adminGovernanceService";
import organizationService from "../services/organizationService";
import partnershipService from "../services/partnershipService";
import OrganizationDetailsModal from "../components/OrganizationDetailsModal";
import OpportunityDetailsModal from "../components/OpportunityDetailsModal";
import {
  getApiErrorMessage,
  type AdminUserItem,
  type OrganizationProfile,
  type PartnershipOpportunity,
} from "../types";

interface ChallengeSummary {
  id: string;
  challengeCode?: string;
  title: string;
  category?: string;
  location?: string;
  authorName?: string;
  status?: string;
}

type GovernanceTab = "users" | "organizations" | "partnerships" | "challenges";

export default function AdminGovernancePage() {
  const [tab, setTab] = useState<GovernanceTab>("users");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [approvalFilter, setApprovalFilter] = useState("all");

  const [orgs, setOrgs] = useState<OrganizationProfile[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<OrganizationProfile | null>(null);

  const [challenges, setChallenges] = useState<ChallengeSummary[]>([]);
  const [partnerships, setPartnerships] = useState<PartnershipOpportunity[]>([]);
  const [selectedOpp, setSelectedOpp] = useState<PartnershipOpportunity | null>(null);

  const loadGovernanceData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [uRes, oRes, cRes, pRes] = await Promise.all([
        adminGovernanceService.listAllUsers({
          search: userSearch.trim() || undefined,
          role: roleFilter !== "all" ? roleFilter : undefined,
          approvalStatus: approvalFilter !== "all" ? approvalFilter : undefined,
          limit: 50,
        }),
        organizationService.listOrganizations({ includeSuspended: true }),
        challengeService.getChallenges({ status: "submitted", limit: 30 }),
        partnershipService.getOpportunities({ includeSuspended: true }),
      ]);
      setUsers(uRes.users || []);
      setOrgs(oRes.organizations || []);
      setChallenges((cRes as { challenges?: ChallengeSummary[] })?.challenges || []);
      setPartnerships(pRes.data?.opportunities || []);
    } catch (err) {
      const msg = getApiErrorMessage(err, "Failed to load governance console.");
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [userSearch, roleFilter, approvalFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadGovernanceData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadGovernanceData]);

  const handleToggleUserActive = async (userItem: AdminUserItem) => {
    setBusyId(userItem.id);
    try {
      await adminGovernanceService.setUserActive(userItem.id, !userItem.isActive);
      toast.success(`${userItem.name} ${userItem.isActive ? "suspended" : "reactivated"}.`);
      void loadGovernanceData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Action failed."));
    } finally {
      setBusyId(null);
    }
  };

  const handleUserApproval = async (userItem: AdminUserItem, approve: boolean) => {
    setBusyId(userItem.id);
    try {
      await adminGovernanceService.setUserApproval(userItem.id, approve);
      toast.success(`${userItem.name} ${approve ? "approved" : "rejected"}.`);
      void loadGovernanceData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Approval update failed."));
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyOrg = async (org: OrganizationProfile, isVerified: boolean, isSuspended: boolean) => {
    setBusyId(org.id);
    try {
      await organizationService.verifyOrganization(org.id, { isVerified, isSuspended });
      toast.success(`Updated organization '${org.name}'.`);
      void loadGovernanceData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not update organization."));
    } finally {
      setBusyId(null);
    }
  };

  const handleModeratePartnership = async (
    opp: PartnershipOpportunity,
    action: "suspend" | "restore" | "close"
  ) => {
    setBusyId(opp.id);
    try {
      await adminGovernanceService.moderatePartnership(
        opp.id,
        action,
        action === "suspend"
          ? "Suspended during administrative review."
          : action === "close"
          ? "Closed by administrator."
          : "Restored by administrator."
      );
      toast.success(`Partnership '${opp.title}' updated.`);
      void loadGovernanceData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Moderation failed."));
    } finally {
      setBusyId(null);
    }
  };

  const handleModerateChallenge = async (ch: ChallengeSummary, targetStatus: "published" | "closed") => {
    setBusyId(ch.id);
    try {
      await challengeService.updateChallengeStatus(ch.id, {
        status: targetStatus,
        reason:
          targetStatus === "published"
            ? "Verified and published via Admin Governance Console."
            : "Closed during administrative moderation.",
      });
      toast.success(`Challenge '${ch.title}' marked as ${targetStatus}.`);
      void loadGovernanceData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not update challenge status."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardLayout title="Admin Governance Console">
      <div className="glass p-6 mb-6 bg-gradient-to-r from-rose-500/15 via-pink-500/10 to-amber-500/10 border-rose-500/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <Shield size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Platform Governance &amp; Moderation Console</h2>
              <p className="text-xs text-white/60 mt-0.5">
                Manage users, verify organizations, moderate partnership offers &amp; review submitted societal challenges.
              </p>
            </div>
          </div>

          <Link to="/analytics" className="btn-primary text-xs px-4 py-2.5 shrink-0">
            Open Analytics &amp; Exports <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* Quick Governance Overview Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <button
          type="button"
          onClick={() => setTab("users")}
          className="glass p-3.5 border border-rose-500/20 hover:border-rose-500/45 text-left transition"
        >
          <p className="text-[11px] text-white/55">Pending Partner Approvals</p>
          <p className="text-lg font-bold text-rose-300 tabular-nums mt-0.5">
            {users.filter((u) => ["university", "industry"].includes(u.role) && u.approvalStatus === "pending").length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setTab("organizations")}
          className="glass p-3.5 border border-cyan-500/20 hover:border-cyan-500/45 text-left transition"
        >
          <p className="text-[11px] text-white/55">Unverified Orgs in Directory</p>
          <p className="text-lg font-bold text-cyan-300 tabular-nums mt-0.5">
            {orgs.filter((o) => !o.isVerified).length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setTab("partnerships")}
          className="glass p-3.5 border border-emerald-500/20 hover:border-emerald-500/45 text-left transition"
        >
          <p className="text-[11px] text-white/55">Active / Moderated Offers</p>
          <p className="text-lg font-bold text-emerald-300 tabular-nums mt-0.5">
            {partnerships.filter((p) => p.status === "Active").length}{" "}
            <span className="text-xs font-normal text-white/45">/ {partnerships.length} total</span>
          </p>
        </button>
        <button
          type="button"
          onClick={() => setTab("challenges")}
          className="glass p-3.5 border border-blue-500/20 hover:border-blue-500/45 text-left transition"
        >
          <p className="text-[11px] text-white/55">Submitted Challenge Queue</p>
          <p className="text-lg font-bold text-blue-300 tabular-nums mt-0.5">{challenges.length}</p>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        <button
          type="button"
          onClick={() => setTab("users")}
          className={`px-4 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition ${
            tab === "users" ? "bg-rose-600 text-white" : "bg-white/5 text-white/60 hover:text-white"
          }`}
        >
          <Users size={15} /> Users ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("organizations")}
          className={`px-4 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition ${
            tab === "organizations" ? "bg-cyan-600 text-white" : "bg-white/5 text-white/60 hover:text-white"
          }`}
        >
          <Building2 size={15} /> Organizations ({orgs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("partnerships")}
          className={`px-4 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition ${
            tab === "partnerships" ? "bg-emerald-600 text-white" : "bg-white/5 text-white/60 hover:text-white"
          }`}
        >
          <HandshakeIcon size={15} /> Partnerships ({partnerships.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("challenges")}
          className={`px-4 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition ${
            tab === "challenges" ? "bg-blue-600 text-white" : "bg-white/5 text-white/60 hover:text-white"
          }`}
        >
          <Compass size={15} /> Submitted Challenges ({challenges.length})
        </button>
      </div>

      {errorMsg && (
        <div className="glass p-4 mb-6 border-red-500/30 bg-red-500/10 flex items-center justify-between gap-3 text-sm text-red-300">
          <span className="inline-flex items-center gap-2">
            <AlertCircle size={16} /> {errorMsg}
          </span>
          <button type="button" onClick={() => void loadGovernanceData()} className="btn-ghost text-xs px-3 py-1.5">
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      {/* TAB: Users */}
      {tab === "users" && (
        <div className="glass p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                className="input pl-9 py-2 text-sm"
                placeholder="Search name, email, org..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>

            <select
              className="input py-2 text-sm"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="all">All Roles</option>
              <option value="citizen">Citizen</option>
              <option value="student">Student</option>
              <option value="university">University</option>
              <option value="industry">Industry</option>
              <option value="admin">Admin</option>
            </select>

            <select
              className="input py-2 text-sm"
              value={approvalFilter}
              onChange={(e) => setApprovalFilter(e.target.value)}
            >
              <option value="all">All Approval States</option>
              <option value="pending">Pending Approval</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          {loading ? (
            <div className="py-8 text-center text-white/40 text-sm">Loading users...</div>
          ) : users.length === 0 ? (
            <div className="py-8 text-center text-white/40 text-sm">No users found matching filters.</div>
          ) : (
            <div className="space-y-2.5">
              {users.map((u) => {
                const isBusy = busyId === u.id;
                const needsApproval = ["university", "industry"].includes(u.role) && u.approvalStatus === "pending";
                return (
                  <div
                    key={u.id}
                    className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white">{u.name}</span>
                        <span className="badge bg-primary-500/20 text-primary-300 text-[10px] uppercase">
                          {u.role}
                        </span>
                        <span
                          className={`badge text-[10px] ${
                            u.approvalStatus === "approved"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : u.approvalStatus === "rejected"
                              ? "bg-red-500/20 text-red-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {u.approvalStatus}
                        </span>
                        {!u.isActive && (
                          <span className="badge bg-red-500/20 text-red-300 text-[10px]">Suspended</span>
                        )}
                      </div>
                      <p className="text-xs text-white/50">
                        {u.email}
                        {u.organization?.name ? ` · ${u.organization.name}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {needsApproval && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleUserApproval(u, true)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-medium inline-flex items-center gap-1"
                          >
                            <Check size={13} /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleUserApproval(u, false)}
                            className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 text-xs font-medium inline-flex items-center gap-1"
                          >
                            <X size={13} /> Reject
                          </button>
                        </>
                      )}

                      {u.role !== "admin" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleUserActive(u)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition ${
                            u.isActive
                              ? "bg-white/10 hover:bg-red-500/20 text-white/80 hover:text-red-300"
                              : "bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300"
                          }`}
                        >
                          {u.isActive ? (
                            <>
                              <UserX size={13} /> Suspend
                            </>
                          ) : (
                            <>
                              <UserCheck size={13} /> Activate
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: Organizations */}
      {tab === "organizations" && (
        <div className="glass p-6 space-y-3">
          <h3 className="text-base font-semibold text-white mb-2">Organization Verification &amp; Oversight</h3>
          {loading ? (
            <div className="py-8 text-center text-white/40 text-sm">Loading organizations...</div>
          ) : orgs.length === 0 ? (
            <p className="text-sm text-white/40 text-center py-8">No organizations registered yet.</p>
          ) : (
            orgs.map((org) => {
              const isBusy = busyId === org.id;
              return (
                <div
                  key={org.id}
                  className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">{org.name}</span>
                      <span className="badge bg-cyan-500/20 text-cyan-300 text-[10px]">{org.orgType}</span>
                      {org.isVerified && (
                        <span className="badge bg-emerald-500/20 text-emerald-300 text-[10px]">Verified</span>
                      )}
                      {org.isSuspended && (
                        <span className="badge bg-red-500/20 text-red-300 text-[10px]">Suspended</span>
                      )}
                    </div>
                    <p className="text-xs text-white/50 mt-0.5">
                      {org.district} {org.contactEmail ? `· ${org.contactEmail}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedOrg(org)}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 text-xs font-medium inline-flex items-center gap-1"
                    >
                      <Eye size={13} /> Details
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleVerifyOrg(org, !org.isVerified, org.isSuspended)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-medium inline-flex items-center gap-1"
                    >
                      <ShieldCheck size={13} /> {org.isVerified ? "Unverify" : "Verify"}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleVerifyOrg(org, org.isVerified, !org.isSuspended)}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-red-500/20 text-white/80 hover:text-red-300 text-xs font-medium inline-flex items-center gap-1"
                    >
                      {org.isSuspended ? <RotateCcw size={13} /> : <Ban size={13} />}
                      {org.isSuspended ? "Restore" : "Suspend"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: Partnerships */}
      {tab === "partnerships" && (
        <div className="glass p-6 space-y-3">
          <h3 className="text-base font-semibold text-white mb-2">Industry Partnership Offers Oversight</h3>
          {loading ? (
            <div className="py-8 text-center text-white/40 text-sm">Loading partnerships...</div>
          ) : partnerships.length === 0 ? (
            <p className="text-sm text-white/40 text-center py-8">No partnership offers available.</p>
          ) : (
            partnerships.map((opp) => {
              const isBusy = busyId === opp.id;
              return (
                <div
                  key={opp.id}
                  className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">{opp.title}</span>
                      <span className="badge bg-emerald-500/20 text-emerald-300 text-[10px]">{opp.type}</span>
                      <span
                        className={`badge text-[10px] ${
                          opp.status === "Suspended"
                            ? "bg-red-500/20 text-red-300"
                            : opp.status === "Active"
                            ? "bg-cyan-500/20 text-cyan-300"
                            : "bg-white/10 text-white/50"
                        }`}
                      >
                        {opp.status}
                      </span>
                    </div>
                    <p className="text-xs text-white/50 mt-0.5">
                      {opp.organizationName} ({opp.industryName}) · Teams: {opp.acceptedTeamsCount}/{opp.maxTeams}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedOpp(opp)}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 text-xs font-medium inline-flex items-center gap-1"
                    >
                      <Eye size={13} /> Details
                    </button>
                    {opp.status === "Suspended" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleModeratePartnership(opp, "restore")}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-medium inline-flex items-center gap-1"
                      >
                        <RotateCcw size={13} /> Restore
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleModeratePartnership(opp, "suspend")}
                        className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 text-xs font-medium inline-flex items-center gap-1"
                      >
                        <Ban size={13} /> Suspend
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: Submitted Challenges Moderation (reusing Module 2 API) */}
      {tab === "challenges" && (
        <div className="glass p-6 space-y-3">
          <h3 className="text-base font-semibold text-white mb-2">Submitted Challenges Awaiting Moderation</h3>
          {loading ? (
            <div className="py-8 text-center text-white/40 text-sm">Loading submitted challenges...</div>
          ) : challenges.length === 0 ? (
            <p className="text-sm text-white/40 text-center py-8">No pending challenge submissions right now.</p>
          ) : (
            challenges.map((ch) => {
              const isBusy = busyId === ch.id;
              return (
                <div
                  key={ch.id}
                  className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs mb-1">
                      <span className="badge bg-primary-500/20 text-primary-300">{ch.category || "General"}</span>
                      {ch.challengeCode && (
                        <span className="text-white/40 font-mono">{ch.challengeCode}</span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-white">{ch.title}</h4>
                    <p className="text-xs text-white/50">
                      By {ch.authorName || "Citizen"} · {ch.location || "Unspecified"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleModerateChallenge(ch, "published")}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-medium inline-flex items-center gap-1"
                    >
                      <Check size={13} /> Publish
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleModerateChallenge(ch, "closed")}
                      className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 text-xs font-medium inline-flex items-center gap-1"
                    >
                      <X size={13} /> Reject / Close
                    </button>
                    <Link to={`/challenges/${ch.id}`} className="btn-ghost text-xs px-3 py-1.5">
                      Inspect <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      <OrganizationDetailsModal organization={selectedOrg} onClose={() => setSelectedOrg(null)} />
      <OpportunityDetailsModal opportunity={selectedOpp} onClose={() => setSelectedOpp(null)} />
    </DashboardLayout>
  );
}
