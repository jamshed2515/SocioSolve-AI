import { X, Building2, MapPin, Globe, Mail, CheckCircle2, Briefcase, ShieldAlert } from "lucide-react";
import type { OrganizationProfile } from "../types";

interface OrganizationDetailsModalProps {
  organization: OrganizationProfile | null;
  onClose: () => void;
}

export default function OrganizationDetailsModal({
  organization,
  onClose,
}: OrganizationDetailsModalProps) {
  if (!organization) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-xl glass bg-dark-800 p-6 sm:p-8 relative my-8 border-cyan-500/30">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 text-white/50 hover:text-white transition"
          aria-label="Close modal"
        >
          <X size={20} />
        </button>

        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="badge bg-cyan-500/20 text-cyan-300 text-xs">{organization.orgType}</span>
          {organization.isVerified ? (
            <span className="badge bg-emerald-500/20 text-emerald-300 text-xs gap-1">
              <CheckCircle2 size={12} /> Verified Organization
            </span>
          ) : (
            <span className="badge bg-amber-500/20 text-amber-300 text-xs">Pending Verification</span>
          )}
          {organization.isSuspended && (
            <span className="badge bg-red-500/20 text-red-300 text-xs gap-1">
              <ShieldAlert size={12} /> Suspended
            </span>
          )}
        </div>

        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
            <Building2 size={22} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">{organization.name}</h2>
            <p className="text-xs text-white/60 flex items-center gap-1.5 mt-1">
              <MapPin size={13} className="text-cyan-400" />
              {organization.district}
              {organization.address ? ` · ${organization.address}` : ""}
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          <div className="p-4 rounded-xl bg-white/5 border border-white/10">
            <p className="text-[11px] uppercase tracking-wider text-white/45 mb-1">About Organization</p>
            <p className="text-sm text-white/80 leading-relaxed">
              {organization.description || "Participating institution in the JanSetu (SocioSolve-AI) ecosystem."}
            </p>
          </div>

          {organization.domains?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-white/70 mb-2">Focus Domains</p>
              <div className="flex flex-wrap gap-1.5">
                {organization.domains.map((d, idx) => (
                  <span key={idx} className="badge bg-primary-500/15 text-primary-300 text-xs">
                    {d}
                  </span>
                ))}
              </div>
            </div>
          )}

          {organization.capabilities?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-white/70 mb-2">Capabilities &amp; Infrastructure</p>
              <div className="flex flex-wrap gap-1.5">
                {organization.capabilities.map((c, idx) => (
                  <span key={idx} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-white/80">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
            <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2 text-white/75">
              <Briefcase size={15} className="text-emerald-400 shrink-0" />
              <span>
                <strong className="text-white">{organization.activeOffersCount || 0}</strong> Active Resource Offers
              </span>
            </div>

            {organization.contactEmail && (
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2 text-white/75 truncate">
                <Mail size={15} className="text-cyan-400 shrink-0" />
                <span className="truncate">{organization.contactEmail}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-5 mt-6 border-t border-white/10">
          {organization.website ? (
            <a
              href={
                organization.website.startsWith("http")
                  ? organization.website
                  : `https://${organization.website}`
              }
              target="_blank"
              rel="noreferrer"
              className="btn-ghost text-xs px-4 py-2 text-cyan-300"
            >
              <Globe size={14} /> Visit Website
            </a>
          ) : (
            <span />
          )}
          <button type="button" onClick={onClose} className="btn-primary text-sm px-5 py-2">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
