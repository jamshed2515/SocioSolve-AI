import { useState, useEffect, useCallback, type FormEvent } from "react";
import toast from "react-hot-toast";
import {
  Building2,
  Search,
  MapPin,
  Globe,
  CheckCircle2,
  ShieldCheck,
  Briefcase,
  Edit3,
  X,
  Plus,
  Eye,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import DashboardLayout from "../../../components/layouts/DashboardLayout";
import { useAuth } from "../../../context/AuthContext";
import organizationService from "../services/organizationService";
import OrganizationDetailsModal from "../components/OrganizationDetailsModal";
import {
  getApiErrorMessage,
  getApiErrorStatus,
  type AuthUserLite,
  type OrganizationProfile,
  type OrganizationType,
} from "../types";

const ORG_TYPES: { value: string; label: string }[] = [
  { value: "", label: "All Organization Types" },
  { value: "HEI", label: "Higher Education Institution (HEI)" },
  { value: "INDUSTRY", label: "Industry Partner" },
  { value: "STARTUP", label: "Startup" },
  { value: "MSME", label: "MSME" },
  { value: "CSR", label: "CSR Organization" },
  { value: "GOV_DEPT", label: "Government Department" },
  { value: "NGO", label: "NGO / Community Org" },
];

const ORG_TYPE_BADGE: Record<string, string> = {
  HEI: "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30",
  INDUSTRY: "bg-blue-500/20 text-blue-300 border border-blue-500/30",
  STARTUP: "bg-violet-500/20 text-violet-300 border border-violet-500/30",
  MSME: "bg-amber-500/20 text-amber-300 border border-amber-500/30",
  CSR: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
  GOV_DEPT: "bg-rose-500/20 text-rose-300 border border-rose-500/30",
  NGO: "bg-teal-500/20 text-teal-300 border border-teal-500/30",
};

export default function OrganizationDirectoryPage() {
  const { user } = useAuth() as { user: AuthUserLite | null };
  const canManageOrg = ["university", "industry", "admin", "citizen"].includes(user?.role || "");
  const isAdmin = user?.role === "admin";

  const [organizations, setOrganizations] = useState<OrganizationProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [search, setSearch] = useState("");
  const [orgType, setOrgType] = useState("");
  const [district, setDistrict] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const [selectedOrg, setSelectedOrg] = useState<OrganizationProfile | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrgId, setEditingOrgId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [orgForm, setOrgForm] = useState({
    name: "",
    orgType: (user?.role === "university" ? "HEI" : user?.role === "citizen" ? "NGO" : "INDUSTRY") as OrganizationType,
    district: "Ranchi",
    address: "",
    website: "",
    description: "",
    domainsText: "",
    capabilitiesText: "",
    contactEmail: user?.email || "",
  });

  const loadOrganizations = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const params: Record<string, unknown> = {};
      if (orgType) params.orgType = orgType;
      if (district.trim()) params.district = district.trim();
      if (verifiedOnly) params.verifiedOnly = true;
      if (search.trim()) params.search = search.trim();
      const res = await organizationService.listOrganizations(params);
      setOrganizations(res.organizations || []);
    } catch (err) {
      const msg = getApiErrorMessage(err, "Failed to load organizations directory.");
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [orgType, district, verifiedOnly, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadOrganizations();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadOrganizations]);

  const handleOpenProfileModal = async () => {
    setEditingOrgId(null);
    if (!isAdmin && ["university", "industry"].includes(user?.role || "")) {
      try {
        const existing = await organizationService.getMyOrganization();
        if (existing) {
          setEditingOrgId(existing.id);
          setOrgForm({
            name: existing.name || "",
            orgType: existing.orgType || "INDUSTRY",
            district: existing.district || "Ranchi",
            address: existing.address || "",
            website: existing.website || "",
            description: existing.description || "",
            domainsText: (existing.domains || []).join(", "),
            capabilitiesText: (existing.capabilities || []).join(", "),
            contactEmail: existing.contactEmail || user?.email || "",
          });
          setModalOpen(true);
          return;
        }
      } catch (err) {
        const status = getApiErrorStatus(err);
        if (status === 401 || status === 403) {
          toast.error(getApiErrorMessage(err, "Authentication or role permission error."));
          return;
        }
        // 404 or null profile -> create fresh
      }
    }
    setOrgForm({
      name: "",
      orgType: (user?.role === "university" ? "HEI" : user?.role === "citizen" ? "NGO" : "INDUSTRY") as OrganizationType,
      district: "Ranchi",
      address: "",
      website: "",
      description: "",
      domainsText: "",
      capabilitiesText: "",
      contactEmail: user?.email || "",
    });
    setModalOpen(true);
  };

  const handleEditOrganizationCard = (org: OrganizationProfile) => {
    setEditingOrgId(org.id);
    setOrgForm({
      name: org.name || "",
      orgType: org.orgType || "INDUSTRY",
      district: org.district || "Ranchi",
      address: org.address || "",
      website: org.website || "",
      description: org.description || "",
      domainsText: (org.domains || []).join(", "),
      capabilitiesText: (org.capabilities || []).join(", "),
      contactEmail: org.contactEmail || user?.email || "",
    });
    setModalOpen(true);
  };

  const handleOpenDetails = async (org: OrganizationProfile) => {
    try {
      const fresh = await organizationService.getOrganizationById(org.id);
      setSelectedOrg(fresh);
    } catch (err) {
      if (getApiErrorStatus(err) === 401 || getApiErrorStatus(err) === 403) {
        toast.error(getApiErrorMessage(err, "Access denied."));
        return;
      }
      setSelectedOrg(org);
    }
  };

  const handleSaveOrg = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = orgForm.name.trim();
    const cleanDistrict = orgForm.district.trim();
    const cleanAddress = orgForm.address.trim();
    const cleanWebsite = orgForm.website.trim();
    const cleanDesc = orgForm.description.trim();
    const cleanEmail = orgForm.contactEmail.trim();
    const domains = orgForm.domainsText.split(",").map((s) => s.trim()).filter(Boolean);
    const capabilities = orgForm.capabilitiesText.split(",").map((s) => s.trim()).filter(Boolean);

    if (cleanName.length < 2 || cleanName.length > 200) {
      toast.error("Organization name must be between 2 and 200 characters.");
      return;
    }
    if (cleanDistrict.length < 2 || cleanDistrict.length > 100) {
      toast.error("District must be between 2 and 100 characters.");
      return;
    }
    if (cleanAddress.length > 300) {
      toast.error("Address must be 300 characters or fewer.");
      return;
    }
    if (cleanWebsite.length > 300) {
      toast.error("Website URL must be 300 characters or fewer.");
      return;
    }
    if (cleanDesc.length > 2000) {
      toast.error("Description must be 2000 characters or fewer.");
      return;
    }
    if (cleanEmail.length > 150) {
      toast.error("Contact email must be 150 characters or fewer.");
      return;
    }
    if (domains.length > 20) {
      toast.error("Specify at most 20 focus domains.");
      return;
    }
    if (capabilities.length > 20) {
      toast.error("Specify at most 20 capabilities.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: cleanName,
        orgType: orgForm.orgType,
        district: cleanDistrict,
        address: cleanAddress || null,
        website: cleanWebsite || null,
        description: cleanDesc || null,
        domains,
        capabilities,
        contactEmail: cleanEmail || null,
      };
      if (editingOrgId) {
        await organizationService.updateOrganization(editingOrgId, payload);
      } else if (isAdmin || user?.role === "citizen") {
        await organizationService.createOrganizationAdmin(payload);
      } else {
        await organizationService.upsertMyOrganization(payload);
      }
      toast.success("Organization profile saved!");
      setModalOpen(false);
      void loadOrganizations();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not save organization profile."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Organization Directory">
      <div className="glass p-6 mb-6 bg-gradient-to-r from-cyan-500/15 via-primary-500/10 to-emerald-500/10 border-cyan-500/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Building2 size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Participating Universities &amp; Industry Directory</h2>
              <p className="text-xs text-white/60 mt-0.5">
                Discover verified HEIs, Startups, MSMEs, CSR bodies, NGOs, and Govt Departments across Jharkhand.
              </p>
            </div>
          </div>

          {canManageOrg && (
            <button
              type="button"
              onClick={() => void handleOpenProfileModal()}
              className="btn-primary text-sm shrink-0"
            >
              {isAdmin || user?.role === "citizen" ? <Plus size={16} /> : <Edit3 size={16} />}
              {isAdmin || user?.role === "citizen" ? "Register Organization" : "Update My Organization"}
            </button>
          )}
        </div>
      </div>

      {/* Quick Category Pills & Status Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {ORG_TYPES.map((t) => {
            const active = orgType === t.value;
            return (
              <button
                key={t.value || "all"}
                type="button"
                onClick={() => setOrgType(t.value)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                  active
                    ? "bg-cyan-500 text-white shadow-md shadow-cyan-500/25"
                    : "bg-white/5 text-white/65 hover:text-white hover:bg-white/10 border border-white/10"
                }`}
              >
                {t.value || "All Types"}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-3 text-xs text-white/55">
          <span>
            <strong className="text-white">{organizations.length}</strong> partners shown ·{" "}
            <strong className="text-emerald-300">{organizations.filter((o) => o.isVerified).length}</strong> verified
          </span>
          {(search || orgType || district || verifiedOnly) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setOrgType("");
                setDistrict("");
                setVerifiedOnly(false);
              }}
              className="text-cyan-300 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="glass p-4 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
        <div className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            type="text"
            className="input pl-9 py-2 text-sm"
            placeholder="Search organizations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="input py-2 text-sm"
          value={orgType}
          onChange={(e) => setOrgType(e.target.value)}
        >
          {ORG_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>

        <input
          type="text"
          className="input py-2 text-sm"
          placeholder="Filter by district (e.g. Ranchi)"
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
        />

        <label className="flex items-center gap-2 text-xs text-white/80 cursor-pointer px-2">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
            className="rounded border-white/20 bg-dark-700 text-primary-500"
          />
          <ShieldCheck size={15} className="text-emerald-400" />
          Verified Partners Only
        </label>
      </div>

      {errorMsg && (
        <div className="glass p-4 mb-6 border-red-500/30 bg-red-500/10 flex items-center justify-between gap-3 text-sm text-red-300">
          <span className="inline-flex items-center gap-2">
            <AlertCircle size={16} /> {errorMsg}
          </span>
          <button type="button" onClick={() => void loadOrganizations()} className="btn-ghost text-xs px-3 py-1.5">
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="glass p-12 flex flex-col items-center justify-center gap-3 text-white/50 text-sm">
          <div className="w-7 h-7 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
          Loading organizations...
        </div>
      ) : organizations.length === 0 ? (
        <div className="glass p-12 text-center text-white/40 text-sm">
          No organizations found matching your filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {organizations.map((org) => (
            <div
              key={org.id}
              className="glass p-5 flex flex-col justify-between border border-white/10 hover:border-cyan-500/40 hover:-translate-y-0.5 transition-all duration-200"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className={`badge text-[11px] ${ORG_TYPE_BADGE[org.orgType] || "bg-cyan-500/20 text-cyan-300"}`}>
                    {org.orgType}
                  </span>
                  {org.isVerified ? (
                    <span className="badge bg-emerald-500/20 text-emerald-300 text-[11px] gap-1">
                      <CheckCircle2 size={12} /> Verified
                    </span>
                  ) : (
                    <span className="badge bg-amber-500/20 text-amber-300 text-[11px]">Pending Verification</span>
                  )}
                </div>

                <div>
                  <h3 className="text-base font-bold text-white">{org.name}</h3>
                  <p className="text-xs text-white/50 flex items-center gap-1.5 mt-1">
                    <MapPin size={12} className="text-cyan-400" /> {org.district}
                    {org.address ? ` · ${org.address}` : ""}
                  </p>
                </div>

                {org.description && (
                  <p className="text-xs text-white/65 line-clamp-3 leading-relaxed">{org.description}</p>
                )}

                {org.domains?.length > 0 && (
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-white/40 mb-1">Focus Domains</p>
                    <div className="flex flex-wrap gap-1">
                      {org.domains.map((d, i) => (
                        <span key={i} className="px-2 py-0.5 rounded-full bg-primary-500/15 text-primary-300 text-[11px]">
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {org.capabilities?.length > 0 && (
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-white/40 mb-1">Capabilities &amp; Labs</p>
                    <div className="flex flex-wrap gap-1">
                      {org.capabilities.map((c, i) => (
                        <span key={i} className="px-2 py-0.5 rounded-md bg-white/5 text-white/75 text-[11px]">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 mt-4 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-white/50 flex items-center gap-1.5">
                  <Briefcase size={13} className="text-emerald-400" />
                  <strong className="text-white">{org.activeOffersCount || 0}</strong> active offers
                </span>
                <div className="flex items-center gap-2">
                  {org.website && (
                    <a
                      href={org.website.startsWith("http") ? org.website : `https://${org.website}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
                    >
                      <Globe size={13} /> Site
                    </a>
                  )}
                  {(isAdmin || (user?.id && org.ownerUserId === user.id)) && (
                    <button
                      type="button"
                      onClick={() => handleEditOrganizationCard(org)}
                      className="btn-ghost text-xs px-2.5 py-1"
                    >
                      <Edit3 size={13} /> Edit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleOpenDetails(org)}
                    className="btn-ghost text-xs px-2.5 py-1"
                  >
                    <Eye size={13} /> View
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <OrganizationDetailsModal organization={selectedOrg} onClose={() => setSelectedOrg(null)} />

      {/* Upsert / Register Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-lg glass bg-dark-800 p-6 sm:p-8 relative my-8 border-cyan-500/30">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="absolute top-5 right-5 text-white/50 hover:text-white"
            >
              <X size={20} />
            </button>
            <h3 className="text-lg font-bold text-white mb-4">
              {editingOrgId ? "Update Organization Profile" : "Register Organization"}
            </h3>
            <form onSubmit={handleSaveOrg} className="space-y-3.5">
              <div>
                <label className="label">Organization Name *</label>
                <input
                  type="text"
                  className="input"
                  value={orgForm.name}
                  onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Type</label>
                  <select
                    className="input"
                    value={orgForm.orgType}
                    onChange={(e) => setOrgForm({ ...orgForm, orgType: e.target.value as OrganizationType })}
                  >
                    {ORG_TYPES.filter((t) => t.value).map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">District *</label>
                  <input
                    type="text"
                    className="input"
                    value={orgForm.district}
                    onChange={(e) => setOrgForm({ ...orgForm, district: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label">Address</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Campus / office street address"
                  value={orgForm.address}
                  onChange={(e) => setOrgForm({ ...orgForm, address: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Website</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="https://..."
                    value={orgForm.website}
                    onChange={(e) => setOrgForm({ ...orgForm, website: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Contact Email</label>
                  <input
                    type="email"
                    className="input"
                    value={orgForm.contactEmail}
                    onChange={(e) => setOrgForm({ ...orgForm, contactEmail: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="label">Focus Domains (comma-separated)</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Clean Water, IoT, Rural Healthcare"
                  value={orgForm.domainsText}
                  onChange={(e) => setOrgForm({ ...orgForm, domainsText: e.target.value })}
                />
              </div>

              <div>
                <label className="label">Capabilities / Lab Facilities (comma-separated)</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Sensor Lab, Seed Grants, Cloud Credits"
                  value={orgForm.capabilitiesText}
                  onChange={(e) => setOrgForm({ ...orgForm, capabilitiesText: e.target.value })}
                />
              </div>

              <div>
                <label className="label">Description</label>
                <textarea
                  rows={3}
                  className="input resize-none"
                  value={orgForm.description}
                  onChange={(e) => setOrgForm({ ...orgForm, description: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-white/10">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-ghost text-sm">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary text-sm">
                  {saving ? "Saving..." : "Save Profile"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
