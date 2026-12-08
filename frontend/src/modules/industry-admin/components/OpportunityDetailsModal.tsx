import {
  X,
  Building2,
  MapPin,
  Calendar,
  DollarSign,
  Users,
  Gift,
  Globe,
  Send,
  Edit3,
} from "lucide-react";
import type { PartnershipOpportunity } from "../types";

interface OpportunityDetailsModalProps {
  opportunity: PartnershipOpportunity | null;
  onClose: () => void;
  canApply?: boolean;
  isApplied?: boolean;
  isOwner?: boolean;
  onApply?: (opportunity: PartnershipOpportunity) => void;
  onEdit?: (opportunity: PartnershipOpportunity) => void;
}

export default function OpportunityDetailsModal({
  opportunity,
  onClose,
  canApply = false,
  isApplied = false,
  isOwner = false,
  onApply,
  onEdit,
}: OpportunityDetailsModalProps) {
  if (!opportunity) return null;

  const accepted = opportunity.acceptedTeamsCount || 0;
  const maxTeams = opportunity.maxTeams || 1;
  const capacityPct = Math.min(100, Math.round((accepted / maxTeams) * 100));
  const isFull = accepted >= maxTeams;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-2xl glass bg-dark-800 p-6 sm:p-8 relative my-8 border-emerald-500/30">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 text-white/50 hover:text-white transition"
          aria-label="Close modal"
        >
          <X size={20} />
        </button>

        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="badge bg-emerald-500/20 text-emerald-300 text-xs">{opportunity.type}</span>
          <span
            className={`badge text-xs ${
              opportunity.status === "Active"
                ? "bg-cyan-500/20 text-cyan-300"
                : opportunity.status === "Suspended"
                ? "bg-red-500/20 text-red-300"
                : "bg-white/10 text-white/60"
            }`}
          >
            {opportunity.status}
          </span>
          {opportunity.district && (
            <span className="text-xs text-white/60 inline-flex items-center gap-1 ml-1">
              <MapPin size={13} className="text-cyan-400" /> {opportunity.district}
            </span>
          )}
        </div>

        <h2 className="text-xl sm:text-2xl font-bold text-white pr-8">{opportunity.title}</h2>
        <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-white/65">
          <span className="inline-flex items-center gap-1.5 text-primary-300 font-medium">
            <Building2 size={14} /> {opportunity.organizationName} ({opportunity.industryName})
          </span>
          {opportunity.organizationWebsite && (
            <a
              href={
                opportunity.organizationWebsite.startsWith("http")
                  ? opportunity.organizationWebsite
                  : `https://${opportunity.organizationWebsite}`
              }
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-cyan-400 hover:underline"
            >
              <Globe size={13} /> Partner Website
            </a>
          )}
          {opportunity.deadline && (
            <span className="inline-flex items-center gap-1 text-white/55">
              <Calendar size={13} /> Deadline: {opportunity.deadline}
            </span>
          )}
        </div>

        <div className="mt-5 space-y-5">
          <div className="p-4 rounded-xl bg-white/5 border border-white/10">
            <p className="text-[11px] uppercase tracking-wider text-white/45 mb-1.5">
              Funding, Mentorship &amp; Collaboration Scope
            </p>
            <p className="text-sm text-white/85 whitespace-pre-line leading-relaxed">
              {opportunity.description}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <p className="text-xs text-amber-300/80 flex items-center gap-1.5">
                <DollarSign size={14} /> Grant / Resource Pledge
              </p>
              <p className="text-lg font-bold text-white mt-1">
                {opportunity.grantAmount > 0
                  ? `₹${opportunity.grantAmount.toLocaleString("en-IN")}`
                  : "In-Kind Mentorship & Resources"}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white/5 border border-white/10">
              <div className="flex items-center justify-between text-xs text-white/70 mb-2">
                <span className="inline-flex items-center gap-1.5">
                  <Users size={14} className="text-emerald-400" /> Team Capacity
                </span>
                <span className="font-bold text-white">
                  {accepted} / {maxTeams} Accepted
                </span>
              </div>
              <div className="h-2 bg-dark-900 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${isFull ? "bg-amber-500" : "bg-emerald-500"}`}
                  style={{ width: `${capacityPct}%` }}
                />
              </div>
              <p className="text-[11px] text-white/45 mt-1.5">
                {isFull
                  ? "Maximum team capacity reached"
                  : `${maxTeams - accepted} team slot(s) remaining`}
              </p>
            </div>
          </div>

          {opportunity.resourcesOffered?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-white/70 mb-2 flex items-center gap-1.5">
                <Gift size={14} className="text-emerald-400" /> Resources Included
              </p>
              <div className="flex flex-wrap gap-2">
                {opportunity.resourcesOffered.map((res, idx) => (
                  <span key={idx} className="px-3 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-white/85">
                    {res}
                  </span>
                ))}
              </div>
            </div>
          )}

          {opportunity.targetCategories?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-white/70 mb-2">Target Challenge Domains</p>
              <div className="flex flex-wrap gap-1.5">
                {opportunity.targetCategories.map((cat, idx) => (
                  <span key={idx} className="badge bg-violet-500/15 text-violet-300 text-[11px]">
                    #{cat}
                  </span>
                ))}
              </div>
            </div>
          )}

          {opportunity.moderationNote && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
              Admin Note: {opportunity.moderationNote}
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-3 pt-5 mt-6 border-t border-white/10">
          <button type="button" onClick={onClose} className="btn-ghost text-sm">
            Close
          </button>

          {isOwner && onEdit && opportunity.status !== "Suspended" && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(opportunity);
              }}
              className="btn-primary text-sm bg-emerald-600 hover:bg-emerald-500"
            >
              <Edit3 size={15} /> Edit Offer
            </button>
          )}

          {canApply && !isApplied && !isFull && opportunity.status === "Active" && onApply && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onApply(opportunity);
              }}
              className="btn-primary text-sm bg-violet-600 hover:bg-violet-500"
            >
              <Send size={15} /> Apply with Team
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
