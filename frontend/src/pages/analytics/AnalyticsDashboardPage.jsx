import { useState, useEffect, useCallback } from "react";
import DashboardLayout from "../../components/layouts/DashboardLayout";
import analyticsService from "../../services/analyticsService";
import ImpactRecordModal from "../../components/analytics/ImpactRecordModal";
import toast from "react-hot-toast";
import {
  BarChart3,
  Download,
  Printer,
  Filter,
  Plus,
  TrendingUp,
  Award,
  Rocket,
  HeartHandshake,
  Compass,
  Users,
  CheckCircle2,
  Building2,
  FileText,
} from "lucide-react";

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

const IMPACT_LABELS = {
  patent_ip: { label: "Patent / IP", badge: "bg-amber-500/20 text-amber-300" },
  startup_incubated: { label: "Startup Incubated", badge: "bg-violet-500/20 text-violet-300" },
  pilot_deployed: { label: "Pilot Deployed", badge: "bg-emerald-500/20 text-emerald-300" },
  community_beneficiary: { label: "Community Impact", badge: "bg-cyan-500/20 text-cyan-300" },
};

export default function AnalyticsDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [impactRecords, setImpactRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [impactModalOpen, setImpactModalOpen] = useState(false);

  const [district, setDistrict] = useState("");
  const [category, setCategory] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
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
      toast.error(err?.response?.data?.detail || "Failed to load impact analytics.");
    } finally {
      setLoading(false);
    }
  }, [district, category, dateFrom, dateTo]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const params = {};
      if (district.trim()) params.district = district.trim();
      if (category) params.category = category;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;
      await analyticsService.exportCsv(params);
      toast.success("CSV analytics report downloaded!");
    } catch {
      toast.error("Failed to export CSV report.");
    } finally {
      setExporting(false);
    }
  };

  const kpis = overview?.kpis || {};
  const impact = overview?.impactSummary || {};

  const topCards = [
    {
      label: "Total Challenges",
      value: kpis.totalChallenges ?? 0,
      sub: `${kpis.publishedChallenges ?? 0} published · ${kpis.resolutionRatePct ?? 0}% resolved`,
      icon: Compass,
      color: "text-cyan-400",
      bg: "bg-cyan-500/10",
    },
    {
      label: "Student Teams & Proposals",
      value: `${kpis.totalTeams ?? 0} / ${kpis.totalProposals ?? 0}`,
      sub: `${kpis.acceptedProposals ?? 0} accepted · Avg ${kpis.averageProposalScore ?? 0} pts`,
      icon: FileText,
      color: "text-violet-400",
      bg: "bg-violet-500/10",
    },
    {
      label: "Industry Grants & Offers",
      value: `₹${(kpis.totalPledgedGrantInr ?? 0).toLocaleString("en-IN")}`,
      sub: `${kpis.activePartnerships ?? 0} active offers · ${kpis.acceptedPartnershipTeams ?? 0} teams backed`,
      icon: Building2,
      color: "text-emerald-400",
      bg: "bg-emerald-500/10",
    },
    {
      label: "Estimated Beneficiaries",
      value: (impact.estimatedBeneficiaries ?? 0).toLocaleString("en-IN"),
      sub: `${impact.pilotsDeployed ?? 0} pilots · ${impact.patentsFiled ?? 0} IPs · ${impact.startupsIncubated ?? 0} startups`,
      icon: HeartHandshake,
      color: "text-amber-400",
      bg: "bg-amber-500/10",
    },
  ];

  return (
    <DashboardLayout title="District & Sector Impact Analytics">
      {/* Header Banner */}
      <div className="glass p-6 mb-6 bg-gradient-to-r from-primary-500/15 via-cyan-500/10 to-emerald-500/10 border-primary-500/25">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary-500/20 border border-primary-500/30 flex items-center justify-center text-primary-400">
              <BarChart3 size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Societal Impact &amp; Ecosystem Analytics</h2>
              <p className="text-xs text-white/60 mt-0.5">
                Live Jharkhand district-wise &amp; sectoral distribution, resolution funnel, industry sponsorships &amp; IP outcomes.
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
              onClick={handleExportCsv}
              disabled={exporting}
              className="btn-ghost text-xs px-4 py-2.5"
            >
              <Download size={15} /> {exporting ? "Exporting..." : "Export CSV"}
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
      <div className="glass p-4 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end print:hidden">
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

      {loading ? (
        <div className="glass p-12 text-center text-white/50 text-sm">Computing ecosystem analytics...</div>
      ) : (
        <div className="space-y-6">
          {/* KPI Summary Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {topCards.map(({ label, value, sub, icon: Icon, color, bg }) => (
              <div key={label} className="stat-card">
                <div className="flex items-center justify-between">
                  <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center`}>
                    <Icon className={color} size={20} />
                  </div>
                  <TrendingUp size={15} className="text-white/30" />
                </div>
                <p className="text-2xl font-extrabold text-white mt-2">{value}</p>
                <p className="text-xs font-semibold text-white/80">{label}</p>
                <p className="text-[11px] text-white/45">{sub}</p>
              </div>
            ))}
          </div>

          {/* District & Sector Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sector Distribution */}
            <div className="glass p-6">
              <h3 className="text-base font-semibold text-white mb-1">Challenges by Sector / Domain</h3>
              <p className="text-xs text-white/45 mb-5">Proportional distribution across societal categories</p>
              {(overview?.challengesByCategory || []).length === 0 ? (
                <p className="text-xs text-white/40 py-8 text-center">No challenges match the current filter.</p>
              ) : (
                <div className="space-y-3.5">
                  {overview.challengesByCategory.map((item) => (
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

            {/* District Distribution */}
            <div className="glass p-6">
              <h3 className="text-base font-semibold text-white mb-1">District-Wise Problem Density</h3>
              <p className="text-xs text-white/45 mb-5">Geographic breakdown across districts and regions</p>
              {(overview?.challengesByDistrict || []).length === 0 ? (
                <p className="text-xs text-white/40 py-8 text-center">No geographic data available for current filter.</p>
              ) : (
                <div className="space-y-3.5 max-h-80 overflow-y-auto pr-1">
                  {overview.challengesByDistrict.map((item) => (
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

          {/* Resolution Funnel + Stakeholder Roles + Partnership Types */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Resolution Funnel */}
            <div className="glass p-6 lg:col-span-2">
              <h3 className="text-base font-semibold text-white mb-1">Problem-to-Deployment Resolution Funnel</h3>
              <p className="text-xs text-white/45 mb-5">Lifecycle progression from citizen challenge report to resolution</p>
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
                        style={{ width: `${Math.min(100, Math.max(st.count > 0 ? 5 : 0, st.conversionPct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Innovation, IP & Stakeholders */}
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
                <div className="space-y-2.5">
                  {(overview?.usersByRole || []).map((r) => (
                    <div key={r.label} className="flex items-center justify-between text-xs">
                      <span className="capitalize text-white/75">{r.label}</span>
                      <span className="font-semibold text-white">
                        {r.count} ({r.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Impact & IP Ledger */}
          <div className="glass p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Rocket size={18} className="text-emerald-400" /> Verified Impact, Patent &amp; Startup Ledger
                </h3>
                <p className="text-xs text-white/45">Recorded field deployments, IP filings, and student ventures</p>
              </div>
              <button
                type="button"
                onClick={() => setImpactModalOpen(true)}
                className="btn-ghost text-xs px-3 py-1.5 print:hidden"
              >
                <Plus size={14} /> Add Record
              </button>
            </div>

            {impactRecords.length === 0 ? (
              <div className="text-center py-8 text-white/40 text-sm">
                <CheckCircle2 className="mx-auto mb-2 text-emerald-400/60" size={26} />
                No explicit IP/startup/pilot records logged yet. Click &ldquo;Log Impact / IP&rdquo; to add one.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {impactRecords.map((rec) => {
                  const meta = IMPACT_LABELS[rec.recordType] || IMPACT_LABELS.pilot_deployed;
                  return (
                    <div key={rec.id} className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`badge text-[10px] ${meta.badge}`}>{meta.label}</span>
                        <span className="text-[11px] text-white/45">{rec.district} · {rec.category}</span>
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
        onCreated={() => loadAnalytics()}
      />
    </DashboardLayout>
  );
}
