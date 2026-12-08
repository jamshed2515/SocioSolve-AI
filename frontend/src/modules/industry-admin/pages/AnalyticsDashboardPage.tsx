import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import {
  BarChart3,
  Download,
  Printer,
  Filter,
  Plus,
  Award,
  Rocket,
  HeartHandshake,
  Compass,
  Users,
  CheckCircle2,
  Building2,
  FileText,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import DashboardLayout from "../../../components/layouts/DashboardLayout";
import { useAuth } from "../../../context/AuthContext";
import analyticsService from "../services/analyticsService";
import ImpactRecordModal from "../components/ImpactRecordModal";
import StatCard from "../components/StatCard";
import "../styles/analytics-print.css";
import {
  getApiErrorMessage,
  type AnalyticsOverviewResponse,
  type AuthUserLite,
  type ImpactRecord,
} from "../types";

const CATEGORIES = [
  "Healthcare",
  "Education",
  "Agriculture",
  "Environment & Water",
  "Waste Management",
  "Smart Cities & Mobility",
  "Renewable Energy",
  "Other",
];

const IMPACT_LABELS: Record<string, { label: string; badge: string }> = {
  patent_ip: { label: "Patent / IP", badge: "bg-amber-500/20 text-amber-300" },
  startup_incubated: { label: "Startup Incubated", badge: "bg-violet-500/20 text-violet-300" },
  pilot_deployed: { label: "Pilot Deployed", badge: "bg-emerald-500/20 text-emerald-300" },
  community_beneficiary: { label: "Community Impact", badge: "bg-cyan-500/20 text-cyan-300" },
};

export default function AnalyticsDashboardPage() {
  const { user } = useAuth() as { user: AuthUserLite | null };
  const isAdmin = user?.role === "admin";

  const [overview, setOverview] = useState<AnalyticsOverviewResponse | null>(null);
  const [impactRecords, setImpactRecords] = useState<ImpactRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [impactModalOpen, setImpactModalOpen] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const [district, setDistrict] = useState("");
  const [category, setCategory] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [impactTypeFilter, setImpactTypeFilter] = useState<string>("all");

  const loadAnalytics = useCallback(async () => {
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setErrorMsg("Start date cannot be later than end date.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg("");
    try {
      const params: Record<string, string | undefined> = {};
      if (district.trim()) params.district = district.trim();
      if (category) params.category = category;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;

      const [ov, imp] = await Promise.all([
        analyticsService.getOverview(params),
        analyticsService.listImpactRecords({
          district: params.district,
          category: params.category,
        }),
      ]);
      setOverview(ov);
      setImpactRecords(imp.records || []);
    } catch (err) {
      const msg = getApiErrorMessage(err, "Failed to load impact analytics.");
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [district, category, dateFrom, dateTo]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAnalytics();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAnalytics]);

  const buildFilterParams = (): Record<string, string | undefined> => {
    const params: Record<string, string | undefined> = {};
    if (district.trim()) params.district = district.trim();
    if (category) params.category = category;
    if (dateFrom) params.date_from = dateFrom;
    if (dateTo) params.date_to = dateTo;
    return params;
  };

  const handleExportCsv = async () => {
    if (dateFrom && dateTo && dateFrom > dateTo) {
      toast.error("Start date cannot be later than end date.");
      return;
    }
    setExportingCsv(true);
    try {
      await analyticsService.exportCsv(buildFilterParams());
      toast.success("CSV analytics report downloaded!");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to export CSV report."));
    } finally {
      setExportingCsv(false);
    }
  };

  const handleExportPdf = async () => {
    if (dateFrom && dateTo && dateFrom > dateTo) {
      toast.error("Start date cannot be later than end date.");
      return;
    }
    setExportingPdf(true);
    try {
      await analyticsService.exportPdf(buildFilterParams());
      toast.success("PDF analytics report downloaded!");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to export PDF report."));
    } finally {
      setExportingPdf(false);
    }
  };

  const handleToggleVerifyImpact = async (rec: ImpactRecord) => {
    setVerifyingId(rec.id);
    try {
      await analyticsService.verifyImpactRecord(rec.id, !rec.verified);
      toast.success(`Marked record as ${!rec.verified ? "verified" : "unverified"}.`);
      void loadAnalytics();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not update verification."));
    } finally {
      setVerifyingId(null);
    }
  };

  const kpis = overview?.kpis || {};
  const impact = overview?.impactSummary || {};

  return (
    <DashboardLayout title="District & Sector Impact Analytics">
      <div className="glass p-6 mb-6 bg-gradient-to-r from-primary-500/15 via-cyan-500/10 to-emerald-500/10 border-primary-500/25">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary-500/20 border border-primary-500/30 flex items-center justify-center text-primary-400">
              <BarChart3 size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Societal Impact &amp; Ecosystem Analytics</h2>
              <p className="text-xs text-white/60 mt-0.5">
                Live Jharkhand district-wise &amp; sectoral distribution, resolution funnel, industry grants &amp; IP outcomes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            <button
              type="button"
              onClick={() => setImpactModalOpen(true)}
              className="btn-primary text-xs px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500"
            >
              <Plus size={15} /> Log Impact / IP
            </button>
            <button
              type="button"
              onClick={() => void handleExportCsv()}
              disabled={exportingCsv}
              className="btn-ghost text-xs px-4 py-2.5"
            >
              <Download size={15} /> {exportingCsv ? "Exporting..." : "Export CSV"}
            </button>
            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={exportingPdf}
              className="btn-ghost text-xs px-4 py-2.5"
            >
              <FileText size={15} /> {exportingPdf ? "Generating..." : "Download PDF"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-ghost text-xs px-4 py-2.5"
            >
              <Printer size={15} /> Print PDF
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="glass p-4 mb-4 space-y-3 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="label text-xs flex items-center gap-1">
              <Filter size={12} /> District
            </label>
            <input
              type="text"
              className="input py-2 text-sm"
              placeholder="e.g. Ranchi, Dhanbad..."
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
            />
          </div>

          <div>
            <label className="label text-xs">Sector / Category</label>
            <select
              className="input py-2 text-sm"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All Sectors</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label text-xs">Date From</label>
            <input
              type="date"
              className="input py-2 text-sm"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>

          <div>
            <label className="label text-xs">Date To</label>
            <input
              type="date"
              className="input py-2 text-sm"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setDistrict("");
              setCategory("");
              setDateFrom("");
              setDateTo("");
            }}
            className="btn-ghost py-2 text-xs h-[42px]"
          >
            Reset Filters
          </button>
        </div>

        {/* One-Click District & Sector Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
          <span className="text-[11px] text-white/45 mr-1">Quick Jharkhand Focus:</span>
          {["", "Ranchi", "Bokaro", "Dhanbad", "Jamshedpur"].map((d) => (
            <button
              key={d || "all-dist"}
              type="button"
              onClick={() => setDistrict(d)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
                district === d
                  ? "bg-primary-500 text-white"
                  : "bg-white/5 text-white/65 hover:text-white hover:bg-white/10"
              }`}
            >
              {d || "All Districts"}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="glass p-4 mb-6 border-red-500/30 bg-red-500/10 flex items-center justify-between gap-3 text-sm text-red-300">
          <span className="inline-flex items-center gap-2">
            <AlertCircle size={16} /> {errorMsg}
          </span>
          <button type="button" onClick={() => void loadAnalytics()} className="btn-ghost text-xs px-3 py-1.5">
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="glass p-12 flex flex-col items-center justify-center gap-3 text-white/50 text-sm">
          <div className="w-7 h-7 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
          Computing ecosystem analytics...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              label="Total Challenges"
              value={kpis.totalChallenges ?? 0}
              subtitle={`${kpis.publishedChallenges ?? 0} published · ${kpis.resolutionRatePct ?? 0}% resolved`}
              icon={Compass}
              colorClass="text-cyan-400"
              bgClass="bg-cyan-500/10"
            />
            <StatCard
              label="Student Teams & Proposals"
              value={`${kpis.totalTeams ?? 0} / ${kpis.totalProposals ?? 0}`}
              subtitle={`${kpis.acceptedProposals ?? 0} accepted · Avg ${kpis.averageProposalScore ?? 0} pts`}
              icon={FileText}
              colorClass="text-violet-400"
              bgClass="bg-violet-500/10"
            />
            <StatCard
              label="Industry Grants & Offers"
              value={`₹${(kpis.totalPledgedGrantInr ?? 0).toLocaleString("en-IN")}`}
              subtitle={`${kpis.activePartnerships ?? 0} active offers · ${kpis.acceptedPartnershipTeams ?? 0} teams backed`}
              icon={Building2}
              colorClass="text-emerald-400"
              bgClass="bg-emerald-500/10"
            />
            <StatCard
              label="Recorded Beneficiaries"
              value={(impact.estimatedBeneficiaries ?? 0).toLocaleString("en-IN")}
              subtitle={`${impact.pilotsDeployed ?? 0} pilots · ${impact.patentsFiled ?? 0} IPs · ${impact.startupsIncubated ?? 0} startups`}
              icon={HeartHandshake}
              colorClass="text-amber-400"
              bgClass="bg-amber-500/10"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass p-6">
              <h3 className="text-base font-semibold text-white mb-1">Challenges by Sector / Domain</h3>
              <p className="text-xs text-white/45 mb-5">Live sectoral breakdown across societal domains</p>
              {(overview?.challengesByCategory || []).length === 0 ? (
                <p className="text-xs text-white/40 py-8 text-center">No challenges match the current filter.</p>
              ) : (
                <div className="space-y-3.5">
                  {overview?.challengesByCategory.map((item) => (
                    <div key={item.label}>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-white/80 font-medium">{item.label}</span>
                        <span className="text-white font-semibold">
                          {item.count} <span className="text-white/40 font-normal">({item.percentage}%)</span>
                        </span>
                      </div>
                      <div className="h-2.5 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-primary-500 to-cyan-400 rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(4, item.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="glass p-6">
              <h3 className="text-base font-semibold text-white mb-1">District-Wise Problem Density</h3>
              <p className="text-xs text-white/45 mb-5">Geographic distribution across districts and regions</p>
              {(overview?.challengesByDistrict || []).length === 0 ? (
                <p className="text-xs text-white/40 py-8 text-center">No geographic data available for current filter.</p>
              ) : (
                <div className="space-y-3.5 max-h-80 overflow-y-auto pr-1">
                  {overview?.challengesByDistrict.map((item) => (
                    <div key={item.label}>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-white/80 font-medium">{item.label}</span>
                        <span className="text-white font-semibold">
                          {item.count} <span className="text-white/40 font-normal">({item.percentage}%)</span>
                        </span>
                      </div>
                      <div className="h-2.5 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(4, item.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="glass p-6 lg:col-span-2">
              <h3 className="text-base font-semibold text-white mb-1">Problem-to-Deployment Resolution Funnel</h3>
              <p className="text-xs text-white/45 mb-5">Lifecycle progression from citizen report to resolution</p>
              <div className="space-y-3">
                {(overview?.resolutionFunnel || []).map((st, idx) => (
                  <div key={st.stage} className="p-3 rounded-xl bg-white/5 border border-white/10">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-white">
                        {idx + 1}. {st.stage}
                      </span>
                      <span className="text-cyan-300 font-bold">
                        {st.count} <span className="text-white/40 font-normal">({st.conversionPct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 bg-dark-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-violet-500 to-emerald-400 rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(st.count > 0 ? 5 : 0, st.conversionPct))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <div className="glass p-6">
                <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
                  <Award size={18} className="text-amber-400" /> Innovation &amp; IP Outcomes
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                    <p className="text-xl font-bold text-white">{impact.patentsFiled ?? 0}</p>
                    <p className="text-[11px] text-amber-300">Patents / IPs Filed</p>
                  </div>
                  <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/20">
                    <p className="text-xl font-bold text-white">{impact.startupsIncubated ?? 0}</p>
                    <p className="text-[11px] text-violet-300">Startups Incubated</p>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                    <p className="text-xl font-bold text-white">{impact.pilotsDeployed ?? 0}</p>
                    <p className="text-[11px] text-emerald-300">Pilots Deployed</p>
                  </div>
                  <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/20">
                    <p className="text-xl font-bold text-white">{impact.verifiedOrganizations ?? 0}</p>
                    <p className="text-[11px] text-cyan-300">Verified Partners</p>
                  </div>
                </div>
              </div>

              <div className="glass p-6">
                <h3 className="text-base font-semibold text-white mb-3 flex items-center gap-2">
                  <Users size={17} className="text-primary-400" /> Registered Stakeholders
                </h3>
                {(overview?.usersByRole || []).length === 0 ? (
                  <p className="text-xs text-white/40">No stakeholders registered yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {overview?.usersByRole.map((r) => (
                      <div key={r.label} className="flex items-center justify-between text-xs">
                        <span className="capitalize text-white/75">{r.label}</span>
                        <span className="font-semibold text-white">
                          {r.count} ({r.percentage}%)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="glass p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Rocket size={18} className="text-emerald-400" /> Verified Impact, Patent &amp; Startup Ledger ({impactRecords.length})
                </h3>
                <p className="text-xs text-white/45">Recorded field deployments, IP filings, and student ventures</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                {[
                  { id: "all", label: "All Records" },
                  { id: "patent_ip", label: "Patents / IP" },
                  { id: "startup_incubated", label: "Startups" },
                  { id: "pilot_deployed", label: "Field Pilots" },
                  { id: "community_beneficiary", label: "Community" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setImpactTypeFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
                      impactTypeFilter === opt.id
                        ? "bg-emerald-500 text-white"
                        : "bg-white/5 text-white/60 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setImpactModalOpen(true)}
                  className="btn-ghost text-xs px-3 py-1.5"
                >
                  <Plus size={14} /> Add Record
                </button>
              </div>
            </div>

            {impactRecords.filter((r) => impactTypeFilter === "all" || r.recordType === impactTypeFilter).length === 0 ? (
              <div className="text-center py-8 text-white/40 text-sm">
                <CheckCircle2 className="mx-auto mb-2 text-emerald-400/60" size={26} />
                No impact records match this category yet. Click &ldquo;Log Impact / IP&rdquo; to record one.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {impactRecords
                  .filter((r) => impactTypeFilter === "all" || r.recordType === impactTypeFilter)
                  .map((rec) => {
                  const meta = IMPACT_LABELS[rec.recordType] || IMPACT_LABELS.pilot_deployed;
                  return (
                    <div key={rec.id} className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className={`badge text-[10px] ${meta.badge}`}>{meta.label}</span>
                          {rec.verified && (
                            <span className="badge bg-emerald-500/20 text-emerald-300 text-[10px] gap-1">
                              <ShieldCheck size={10} /> Verified
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-white/45">
                          {rec.district} · {rec.category}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-white">{rec.title}</h4>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-white/60">
                        {rec.beneficiariesCount > 0 && (
                          <span className="text-emerald-300 font-medium">
                            {rec.beneficiariesCount.toLocaleString("en-IN")} beneficiaries
                          </span>
                        )}
                        {rec.filingCode && <span className="font-mono text-amber-300">{rec.filingCode}</span>}
                        {rec.organizationName && <span>{rec.organizationName}</span>}
                      </div>
                      {rec.notes && <p className="text-xs text-white/50">{rec.notes}</p>}

                      {isAdmin && (
                        <div className="pt-2 border-t border-white/5 flex justify-end print:hidden">
                          <button
                            type="button"
                            disabled={verifyingId === rec.id}
                            onClick={() => void handleToggleVerifyImpact(rec)}
                            className="text-[11px] text-cyan-300 hover:underline disabled:opacity-50"
                          >
                            {rec.verified ? "Mark Unverified" : "Verify Outcome"}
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
      )}

      <ImpactRecordModal
        isOpen={impactModalOpen}
        onClose={() => setImpactModalOpen(false)}
        onCreated={() => void loadAnalytics()}
      />
    </DashboardLayout>
  );
}
