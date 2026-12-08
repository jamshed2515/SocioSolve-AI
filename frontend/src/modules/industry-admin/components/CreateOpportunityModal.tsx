import { useState, useEffect, type FormEvent, type KeyboardEvent } from "react";
import { X, Plus, Sparkles, Building2, Layers, Gift, MapPin, DollarSign, Calendar } from "lucide-react";
import toast from "react-hot-toast";
import partnershipService from "../services/partnershipService";
import {
  getApiErrorMessage,
  type OpportunityType,
  type PartnershipOpportunity,
} from "../types";

const DEFAULT_CATEGORIES = [
  "Healthcare",
  "Environment & Water",
  "Education",
  "Agriculture",
  "Waste Management",
  "Smart Cities & Mobility",
  "Renewable Energy",
  "Other",
];

const OFFER_TYPES: OpportunityType[] = [
  "Mentorship",
  "Seed Funding",
  "Funding",
  "Dataset",
  "Lab Infrastructure",
  "Pilot Deployment",
  "Internship",
];

interface CreateOpportunityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (opportunity: PartnershipOpportunity) => void;
  editingOpportunity?: PartnershipOpportunity | null;
}

export default function CreateOpportunityModal({
  isOpen,
  onClose,
  onSaved,
  editingOpportunity = null,
}: CreateOpportunityModalProps) {
  const isEditMode = Boolean(editingOpportunity);
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<OpportunityType>("Mentorship");
  const [description, setDescription] = useState("");
  const [maxTeams, setMaxTeams] = useState("3");
  const [grantAmount, setGrantAmount] = useState("");
  const [district, setDistrict] = useState("Ranchi");
  const [deadline, setDeadline] = useState("");
  const [categories, setCategories] = useState<string[]>(["Environment & Water"]);
  const [newCategory, setNewCategory] = useState("");
  const [resources, setResources] = useState<string[]>([]);
  const [newResource, setNewResource] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    if (editingOpportunity) {
      setTitle(editingOpportunity.title || "");
      setType(editingOpportunity.type || "Mentorship");
      setDescription(editingOpportunity.description || "");
      setMaxTeams(String(editingOpportunity.maxTeams || 3));
      setGrantAmount(editingOpportunity.grantAmount ? String(editingOpportunity.grantAmount) : "");
      setDistrict(editingOpportunity.district || "");
      setDeadline(editingOpportunity.deadline || "");
      setCategories(editingOpportunity.targetCategories?.length ? editingOpportunity.targetCategories : ["Environment & Water"]);
      setResources(editingOpportunity.resourcesOffered || []);
    } else {
      setTitle("");
      setType("Mentorship");
      setDescription("");
      setMaxTeams("3");
      setGrantAmount("");
      setDistrict("Ranchi");
      setDeadline("");
      setCategories(["Environment & Water"]);
      setResources([]);
    }
  }, [isOpen, editingOpportunity]);

  if (!isOpen) return null;

  const toggleCategory = (cat: string) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleAddCustomCategory = () => {
    const trimmed = newCategory.trim();
    if (trimmed && !categories.includes(trimmed)) {
      setCategories((prev) => [...prev, trimmed]);
      setNewCategory("");
    }
  };

  const handleAddResource = () => {
    const trimmed = newResource.trim();
    if (trimmed && !resources.includes(trimmed)) {
      setResources((prev) => [...prev, trimmed]);
      setNewResource("");
    }
  };

  const handleResourceKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddResource();
    }
  };

  const handleRemoveResource = (index: number) => {
    setResources((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    const cleanDistrict = district.trim();
    const cleanDeadline = deadline.trim();

    if (cleanTitle.length < 5 || cleanTitle.length > 150) {
      toast.error("Title must be between 5 and 150 characters.");
      return;
    }
    if (cleanDesc.length < 20 || cleanDesc.length > 3000) {
      toast.error("Description must be between 20 and 3000 characters.");
      return;
    }
    if (categories.length === 0) {
      toast.error("Select at least one target category.");
      return;
    }
    if (resources.length === 0) {
      toast.error("Specify at least one resource offered.");
      return;
    }
    if (cleanDistrict.length > 100) {
      toast.error("District must be 100 characters or fewer.");
      return;
    }
    if (cleanDeadline.length > 50) {
      toast.error("Deadline must be 50 characters or fewer.");
      return;
    }

    const parsedMaxTeams = Number(maxTeams);
    if (!Number.isInteger(parsedMaxTeams) || parsedMaxTeams < 1 || parsedMaxTeams > 50) {
      toast.error("Max teams capacity must be a whole number between 1 and 50.");
      return;
    }

    const parsedGrant = grantAmount.trim() === "" ? 0 : Number(grantAmount);
    if (!Number.isFinite(parsedGrant) || parsedGrant < 0 || parsedGrant > 100000000) {
      toast.error("Grant amount must be between ₹0 and ₹10,00,00,000.");
      return;
    }

    if (editingOpportunity && parsedMaxTeams < (editingOpportunity.acceptedTeamsCount || 0)) {
      toast.error(`Max teams cannot be less than accepted teams (${editingOpportunity.acceptedTeamsCount}).`);
      return;
    }

    setLoading(true);
    try {
      const payload = {
        title: cleanTitle,
        type,
        description: cleanDesc,
        targetCategories: categories,
        resourcesOffered: resources,
        grantAmount: parsedGrant,
        district: cleanDistrict || null,
        deadline: cleanDeadline || null,
        maxTeams: parsedMaxTeams,
      };

      const res = editingOpportunity
        ? await partnershipService.updateOpportunity(editingOpportunity.id, payload)
        : await partnershipService.createOpportunity(payload);

      toast.success(
        isEditMode
          ? "Partnership opportunity updated!"
          : "Partnership opportunity published successfully!"
      );
      if (onSaved) onSaved(res.data);
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to save partnership opportunity."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-2xl glass bg-dark-800 p-6 sm:p-8 relative my-8 border-emerald-500/30">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 text-white/50 hover:text-white transition"
          aria-label="Close modal"
        >
          <X size={20} />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Sparkles size={20} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">
              {isEditMode ? "Edit Partnership Opportunity" : "Publish Resource Offer"}
            </h2>
            <p className="text-xs text-white/50">
              Offer mentorship, seed funding, datasets, lab equipment, or pilot sites to student teams
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Opportunity Title *</label>
            <input
              type="text"
              className="input"
              placeholder="e.g. CleanTech IoT Prototype Grant & Mentorship"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="label flex items-center gap-1.5">
                <Building2 size={14} className="text-emerald-400" /> Offer Type *
              </label>
              <select
                className="input"
                value={type}
                onChange={(e) => setType(e.target.value as OpportunityType)}
              >
                {OFFER_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Max Teams Allowed *</label>
              <input
                type="number"
                min={editingOpportunity?.acceptedTeamsCount || 1}
                max={50}
                className="input"
                value={maxTeams}
                onChange={(e) => setMaxTeams(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label flex items-center gap-1.5">
                <DollarSign size={14} className="text-amber-400" /> Grant Pledge (INR)
              </label>
              <input
                type="number"
                min={0}
                step="1000"
                className="input"
                placeholder="e.g. 50000"
                value={grantAmount}
                onChange={(e) => setGrantAmount(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label flex items-center gap-1.5">
                <MapPin size={14} className="text-cyan-400" /> Target District / Region
              </label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Ranchi, Dhanbad"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              />
            </div>
            <div>
              <label className="label flex items-center gap-1.5">
                <Calendar size={14} className="text-primary-400" /> Application Deadline
              </label>
              <input
                type="date"
                className="input"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="label">Funding, Mentorship &amp; Eligibility Details *</label>
            <textarea
              rows={3}
              className="input resize-none"
              placeholder="Explain mentorship hours, seed funding milestones, lab access, or dataset availability..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="label flex items-center gap-1.5">
              <Layers size={14} className="text-primary-400" /> Target Challenge Categories *
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {Array.from(new Set([...DEFAULT_CATEGORIES, ...categories])).map((cat) => {
                const active = categories.includes(cat);
                return (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => toggleCategory(cat)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition border ${
                      active
                        ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                        : "bg-white/5 border-white/10 text-white/60 hover:text-white"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                className="input py-2 text-xs"
                placeholder="Add custom category..."
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
              />
              <button
                type="button"
                onClick={handleAddCustomCategory}
                className="btn-ghost py-2 px-3 text-xs shrink-0"
              >
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          <div>
            <label className="label flex items-center gap-1.5">
              <Gift size={14} className="text-amber-400" /> Resources Offered *
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                className="input py-2 text-xs"
                placeholder="e.g. Cloud Credits, Weekly Mentor Hours, IoT Lab Access"
                value={newResource}
                onChange={(e) => setNewResource(e.target.value)}
                onKeyDown={handleResourceKeyDown}
              />
              <button
                type="button"
                onClick={handleAddResource}
                className="btn-primary py-2 px-3 text-xs shrink-0 bg-emerald-600 hover:bg-emerald-500"
              >
                <Plus size={14} /> Add
              </button>
            </div>
            {resources.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {resources.map((res, idx) => (
                  <span key={idx} className="badge bg-white/10 text-white/90 gap-1.5 pr-2">
                    {res}
                    <button
                      type="button"
                      onClick={() => handleRemoveResource(idx)}
                      className="text-white/50 hover:text-red-400"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
            <button type="button" onClick={onClose} disabled={loading} className="btn-ghost text-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary text-sm bg-emerald-600 hover:bg-emerald-500"
            >
              {loading
                ? "Saving..."
                : isEditMode
                ? "Save Changes"
                : "Publish Opportunity"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
