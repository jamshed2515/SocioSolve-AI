import { useState } from "react";
import { X, Award, MapPin, Users, FileCheck } from "lucide-react";
import toast from "react-hot-toast";
import analyticsService from "../../services/analyticsService";

const RECORD_TYPES = [
  { value: "patent_ip", label: "Patent / IP Filing" },
  { value: "startup_incubated", label: "Student Startup Incubated" },
  { value: "pilot_deployed", label: "Field Pilot Deployed" },
  { value: "community_beneficiary", label: "Community Impact Milestone" },
];

const CATEGORIES = [
  "Environment & Water",
  "Healthcare",
  "Education",
  "Agriculture",
  "Waste Management",
  "Smart Cities & Mobility",
  "Renewable Energy",
  "Other",
];

export default function ImpactRecordModal({ isOpen, onClose, onCreated }) {
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState("");
  const [recordType, setRecordType] = useState("pilot_deployed");
  const [district, setDistrict] = useState("Ranchi");
  const [category, setCategory] = useState("Environment & Water");
  const [beneficiariesCount, setBeneficiariesCount] = useState("250");
  const [filingCode, setFilingCode] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [notes, setNotes] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      return toast.error("Title must be at least 3 characters.");
    }

    setLoading(true);
    try {
      const created = await analyticsService.createImpactRecord({
        title: title.trim(),
        recordType,
        district: district.trim() || "Ranchi",
        category,
        beneficiariesCount: parseInt(beneficiariesCount, 10) || 0,
        filingCode: filingCode.trim() || null,
        organizationName: organizationName.trim() || null,
        notes: notes.trim() || null,
      });
      toast.success("Impact & IP milestone recorded!");
      setTitle("");
      setFilingCode("");
      setNotes("");
      if (onCreated) onCreated(created);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Failed to record impact milestone.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-lg glass bg-dark-800 p-6 sm:p-8 relative my-8 border-primary-500/30">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-white/50 hover:text-white transition"
          aria-label="Close modal"
        >
          <X size={20} />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-primary-500/20 border border-primary-500/30 flex items-center justify-center text-primary-400">
            <Award size={20} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Log Innovation & Impact Outcome</h2>
            <p className="text-xs text-white/50">Track patents, startups incubated, field pilots & beneficiary impact</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Outcome / Milestone Title *</label>
            <input
              type="text"
              className="input"
              placeholder="e.g. Solar Water Purifier Pilot in Khunti Block"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Milestone Type *</label>
              <select
                className="input"
                value={recordType}
                onChange={(e) => setRecordType(e.target.value)}
              >
                {RECORD_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Sector / Category *</label>
              <select
                className="input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label flex items-center gap-1.5">
                <MapPin size={13} className="text-cyan-400" /> District *
              </label>
              <input
                type="text"
                className="input"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label flex items-center gap-1.5">
                <Users size={13} className="text-emerald-400" /> Beneficiaries Reached
              </label>
              <input
                type="number"
                min={0}
                className="input"
                value={beneficiariesCount}
                onChange={(e) => setBeneficiariesCount(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label flex items-center gap-1.5">
                <FileCheck size={13} className="text-amber-400" /> Patent / Filing Code
              </label>
              <input
                type="text"
                className="input"
                placeholder="e.g. IN-2026-410082"
                value={filingCode}
                onChange={(e) => setFilingCode(e.target.value)}
              />
            </div>
            <div>
              <label className="label">University / Partner Org</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. BIT Mesra IIC"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="label">Verification Notes</label>
            <textarea
              rows={2}
              className="input resize-none"
              placeholder="Deployment summary, pilot outcome metrics, or startup registration details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-white/10">
            <button type="button" onClick={onClose} disabled={loading} className="btn-ghost text-sm">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="btn-primary text-sm">
              {loading ? "Saving..." : "Record Impact Milestone"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
