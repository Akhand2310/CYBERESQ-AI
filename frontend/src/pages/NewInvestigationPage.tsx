import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Loader2, Lock, RotateCcw, Send, ShieldAlert } from "lucide-react";
import { api } from "../api/client";
import { EvidenceDropzone, SelectedEvidenceFile } from "../components/EvidenceDropzone";
import { useApp } from "../context/AppContext";
import { INCIDENT_CATEGORIES, Language } from "../types";

export const NewInvestigationPage: React.FC = () => {
  const { language, t, refreshActivity } = useApp();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [incidentDate, setIncidentDate] = useState("");
  const [category, setCategory] = useState("");
  const [analysisLang, setAnalysisLang] = useState<Language>(language);
  const [files, setFiles] = useState<SelectedEvidenceFile[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const handleReset = () => {
    files.forEach((f) => {
      if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    });
    setTitle("");
    setDescription("");
    setIncidentDate("");
    setCategory("");
    setFiles([]);
    setError(null);
    setUploadProgress(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 3) {
      setError("Please provide an investigation title (at least 3 characters).");
      return;
    }
    if (description.trim().length < 10) {
      setError("Please describe what happened (at least 10 characters) so the investigation engine has context.");
      return;
    }

    const formData = new FormData();
    formData.append("title", title.trim());
    formData.append("description", description.trim());
    if (incidentDate) formData.append("incident_date", incidentDate);
    if (category) formData.append("user_selected_category", category);
    formData.append("preferred_language", analysisLang);
    files.forEach((item) => {
      formData.append("files", item.file);
    });

    setSubmitting(true);
    setUploadProgress(0);
    try {
      const created = await api.createInvestigationWithProgress(formData, (pct) => {
        setUploadProgress(pct);
      });
      refreshActivity();
      navigate(`/investigations/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit investigation.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Mandatory Safety & Privacy Banner */}
      <div className="rounded-lg border border-cyberred-700/60 bg-cyberred-950/30 p-4 flex items-start gap-3">
        <Lock className="w-5 h-5 text-cyberred-400 shrink-0 mt-0.5" />
        <div>
          <h2 className="text-sm font-semibold text-cyberred-300">{t("privacyBannerTitle")}</h2>
          <p className="text-xs text-zinc-300 mt-1 leading-relaxed">{t("privacyBannerBody")}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5 sm:p-7 space-y-6">
        <div className="border-b border-zinc-800 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">Submit Incident Evidence</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Provide a description in English, Hindi, or mixed Hinglish and attach any screenshots, emails, PDFs, or audio.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 disabled:opacity-50 self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Form
          </button>
        </div>

        {error && (
          <div className="rounded-md border border-cyberred-700 bg-cyberred-950/50 p-3.5 flex items-start gap-2.5 text-xs text-cyberred-200">
            <AlertCircle className="w-4 h-4 text-cyberred-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Investigation Title <span className="text-cyberred-500">*</span>
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={submitting}
              placeholder="e.g., Suspicious Bank KYC Update SMS or Fake Courier Payment Request"
              className="w-full px-3.5 py-2.5 text-sm rounded-md bg-obsidian-950 border border-zinc-800 text-white placeholder-zinc-500 focus:outline-none focus:border-cyberred-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Preferred Analysis Language <span className="text-cyberred-500">*</span>
            </label>
            <select
              value={analysisLang}
              onChange={(e) => setAnalysisLang(e.target.value as Language)}
              disabled={submitting}
              className="w-full px-3.5 py-2.5 text-sm rounded-md bg-obsidian-950 border border-zinc-800 text-white focus:outline-none focus:border-cyberred-600"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi (हिन्दी)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Optional Incident Date
            </label>
            <input
              type="date"
              value={incidentDate}
              onChange={(e) => setIncidentDate(e.target.value)}
              disabled={submitting}
              className="w-full px-3.5 py-2.5 text-sm rounded-md bg-obsidian-950 border border-zinc-800 text-white focus:outline-none focus:border-cyberred-600"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Optional Suspected Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={submitting}
              className="w-full px-3.5 py-2.5 text-sm rounded-md bg-obsidian-950 border border-zinc-800 text-white focus:outline-none focus:border-cyberred-600"
            >
              <option value="">Let AI classify automatically</option>
              {INCIDENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Incident Description / Suspicious Message Content <span className="text-cyberred-500">*</span>
          </label>
          <textarea
            required
            minLength={10}
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={submitting}
            placeholder="Describe how you were contacted, paste suspicious text/links (without clicking them), and mention if any money or account access may have been affected. Do NOT enter passwords, OTPs, or full card numbers."
            className="w-full px-3.5 py-2.5 text-sm rounded-md bg-obsidian-950 border border-zinc-800 text-white placeholder-zinc-500 focus:outline-none focus:border-cyberred-600 leading-relaxed"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-2">
            Evidence Attachments (Optional)
          </label>
          <EvidenceDropzone files={files} onChange={setFiles} disabled={submitting} />
        </div>

        {submitting && (
          <div className="rounded-md border border-zinc-800 bg-obsidian-950 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 flex items-center gap-2">
                <Loader2 className="w-4 h-4 text-cyberred-500 animate-spin" />
                {uploadProgress < 100
                  ? "Uploading and validating evidence..."
                  : "Running deterministic extraction & Gemini AI analysis..."}
              </span>
              <span className="font-mono text-zinc-400">{uploadProgress}%</span>
            </div>
            <div className="h-2 rounded-full bg-obsidian-800 overflow-hidden">
              <div
                className="h-full bg-cyberred-600 transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <ShieldAlert className="w-4 h-4 text-zinc-400 shrink-0" />
            <span>Suspicious links and uploaded files are never opened or executed.</span>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-cyberred-600 hover:bg-cyberred-500 text-white text-sm font-semibold disabled:opacity-60 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {t("analyzingBtn")}
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                {t("submitEvidence")}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
