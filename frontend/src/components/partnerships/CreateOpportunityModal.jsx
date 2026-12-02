import { useState } from "react";
import { X, Plus, Sparkles, Building2, Layers, Gift, MapPin, DollarSign, Calendar } from "lucide-react";
import toast from "react-hot-toast";
import partnershipService from "../../services/partnershipService";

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

const OFFER_TYPES = [
  "Mentorship",
  "Seed Funding",
  "Funding",
  "Dataset",
  "Lab Infrastructure",
  "Pilot Deployment",
  "Internship",
];

export default function CreateOpportunityModal({ isOpen, onClose, onCreated }) {
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState("");
  const [type, setType] = useState("Mentorship");
  const [description, setDescription] = useState("");
  const [maxTeams, setMaxTeams] = useState(3);
  const [grantAmount, setGrantAmount] = useState("");
  const [district, setDistrict] = useState("Ranchi");
  const [deadline, setDeadline] = useState("");
  const [categories, setCategories] = useState(["Environment & Water"]);
  const [newCategory, setNewCategory] = useState("");
  const [resources, setResources] = useState([]);
  const [newResource, setNewResource] = useState("");

  if (!isOpen) return null;

  const toggleCategory = (cat) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleAddCustomCategory = (e) => {
    e.preventDefault();
    const trimmed = newCategory.trim();
    if (trimmed && !categories.includes(trimmed)) {
      setCategories((prev) => [...prev, trimmed]);
      setNewCategory("");
    }
  };

  const handleAddResource = (e) => {
    e.preventDefault();
    const trimmed = newResource.trim();
    if (trimmed && !resources.includes(trimmed)) {
      setResources((prev) => [...prev, trimmed]);
      setNewResource("");
    }
  };

  const handleRemoveResource = (index) => {
    setResources((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (title.trim().length < 5) return toast.error("Title must be at least 5 characters.");
    if (description.trim().length < 20) return toast.error("Description must be at least 20 characters.");
    if (categories.length === 0) return toast.error("Select at least one target category.");
    if (resources.length === 0) return toast.error("Specify at least one resource offered.");

    setLoading(true);
    try {
      const payload = {
        title: title.trim(),
        type,
        description: description.trim(),
        targetCategories: categories,
        resourcesOffered: resources,
        grantAmount: parseFloat(grantAmount) || 0,
        district: district.trim() || null,
        deadline: deadline.trim() || null,
        maxTeams: parseInt(maxTeams, 10) || 3,
      };

      const res = await partnershipService.createOpportunity(payload);
      toast.success("Partnership opportunity published successfully!");
      setTitle("");
      setDescription("");
      setResources([]);
      setGrantAmount("");
      if (onCreated) onCreated(res.data);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Failed to create opportunity.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-2xl glass bg-dark-800 p-6 sm:p-8 relative my-8 border-emerald-500/30">
        <button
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
            <h2 className="text-xl font-bold text-white">Create Partnership Opportunity</h2>
            <p className="text-xs text-white/50">Offer mentorship, seed grants, lab infrastructure, or pilot sites to student teams</p>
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
              <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
                {OFFER_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Max Teams Allowed *</label>
              <input
                type="number"
                min={1}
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
                placeholder="e.g. Ranchi, Dhanbad, All Jharkhand"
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
            <label className="label">Description & Eligibility *</label>
            <textarea
              rows={3}
              className="input resize-none"
              placeholder="Explain what student teams will gain, milestone expectations, and required focus areas..."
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
                onKeyDown={(e) => e.key === "Enter" && handleAddResource(e)}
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
                  <span
                    key={idx}
                    className="badge bg-white/10 text-white/90 gap-1.5 pr-2"
                  >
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
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="btn-ghost text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary text-sm bg-emerald-600 hover:bg-emerald-500"
            >
              {loading ? "Publishing..." : "Publish Opportunity"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
