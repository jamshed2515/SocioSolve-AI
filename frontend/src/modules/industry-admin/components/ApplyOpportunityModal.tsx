import { useState, useEffect, type FormEvent } from "react";
import { X, Users, Send, Building2, FileText } from "lucide-react";
import toast from "react-hot-toast";
import partnershipService from "../services/partnershipService";
import proposalService from "../../../services/proposalService";
import api from "../../../services/api";
import {
  getApiErrorMessage,
  type PartnershipApplication,
  type PartnershipOpportunity,
} from "../types";

interface TeamOption {
  id: string;
  name: string;
  members?: unknown[];
}

interface ProposalOption {
  id: string;
  title: string;
  proposalCode?: string;
}

interface ApplyOpportunityModalProps {
  isOpen: boolean;
  onClose: () => void;
  opportunity: PartnershipOpportunity | null;
  onApplied?: (application: PartnershipApplication) => void;
}

export default function ApplyOpportunityModal({
  isOpen,
  onClose,
  opportunity,
  onApplied,
}: ApplyOpportunityModalProps) {
  const [loading, setLoading] = useState(false);
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [proposals, setProposals] = useState<ProposalOption[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [teamName, setTeamName] = useState("");
  const [selectedProposalId, setSelectedProposalId] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    Promise.allSettled([
      api.get<{ teams?: TeamOption[] }>("/teams/my", { params: { limit: 25 } }),
      proposalService.listMyProposals({ limit: 25 }),
    ]).then(([teamsRes, propsRes]) => {
      if (!active) return;
      if (teamsRes.status === "fulfilled") {
        const list = teamsRes.value?.data?.teams || [];
        setTeams(list);
        if (list.length > 0) {
          setSelectedTeamId(list[0].id);
          setTeamName(list[0].name);
        }
      }
      if (propsRes.status === "fulfilled") {
        const propList = (propsRes.value as { items?: ProposalOption[] })?.items || [];
        setProposals(propList);
      }
    });

    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen || !opportunity) return null;

  const handleSelectTeam = (tid: string) => {
    setSelectedTeamId(tid);
    const found = teams.find((t) => t.id === tid);
    if (found) {
      setTeamName(found.name);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanTeamName = teamName.trim();
    const cleanMessage = message.trim();

    if (cleanTeamName.length < 2 || cleanTeamName.length > 100) {
      toast.error("Team name must be between 2 and 100 characters.");
      return;
    }
    if (cleanMessage.length < 20 || cleanMessage.length > 2000) {
      toast.error("Pitch message must be between 20 and 2000 characters.");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        teamName: cleanTeamName,
        teamId: selectedTeamId || null,
        proposalId: selectedProposalId || null,
        message: cleanMessage,
      };
      const res = await partnershipService.applyToOpportunity(opportunity.id, payload);
      toast.success("Application submitted successfully! The industry partner has been notified.");
      setMessage("");
      if (onApplied) onApplied(res.data);
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to submit application."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-lg glass bg-dark-800 p-6 sm:p-8 relative my-8 border-violet-500/30">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 text-white/50 hover:text-white transition"
          aria-label="Close modal"
        >
          <X size={20} />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center text-violet-400">
            <Users size={20} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Apply as Student Team</h2>
            <p className="text-xs text-white/50">Link your Module 3 team and pitch your societal solution</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white/5 border border-white/10 mb-5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-white text-sm truncate">{opportunity.title}</span>
            <span className="badge bg-emerald-500/20 text-emerald-300 shrink-0">{opportunity.type}</span>
          </div>
          <p className="text-white/60 flex items-center gap-1.5">
            <Building2 size={13} className="text-primary-400" />
            {opportunity.organizationName}
            {opportunity.district ? ` · ${opportunity.district}` : ""}
          </p>
          <p className="text-white/50">
            Team Capacity: <strong className="text-white">{opportunity.acceptedTeamsCount || 0}</strong>/{opportunity.maxTeams} accepted
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {teams.length > 0 && (
            <div>
              <label className="label flex items-center gap-1.5">
                <Users size={13} className="text-violet-400" /> Select Your Team (Module 3)
              </label>
              <select
                className="input"
                value={selectedTeamId}
                onChange={(e) => handleSelectTeam(e.target.value)}
              >
                <option value="">-- Enter Team Name Manually --</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.members?.length || 1} members)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="label">Team Name *</label>
            <input
              type="text"
              className="input"
              placeholder="e.g. EcoInnovators, SolarGrid Alpha"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              required
            />
          </div>

          {proposals.length > 0 && (
            <div>
              <label className="label flex items-center gap-1.5">
                <FileText size={13} className="text-cyan-400" /> Link Solution Proposal (Optional)
              </label>
              <select
                className="input"
                value={selectedProposalId}
                onChange={(e) => setSelectedProposalId(e.target.value)}
              >
                <option value="">No linked proposal</option>
                {proposals.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.proposalCode ? `[${p.proposalCode}] ` : ""}{p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="label">Application Message &amp; Pitch *</label>
            <textarea
              rows={4}
              className="input resize-none"
              placeholder="Describe your challenge solution, prototype status, and how this partnership accelerates field deployment..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-white/10">
            <button type="button" onClick={onClose} disabled={loading} className="btn-ghost text-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary text-sm bg-violet-600 hover:bg-violet-500"
            >
              {loading ? (
                "Submitting..."
              ) : (
                <>
                  <Send size={15} /> Submit Application
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
