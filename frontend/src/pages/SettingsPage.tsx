import React, { useEffect, useState } from "react";
import { Database, Globe, Lock, Server, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { ConfirmModal } from "../components/ConfirmModal";
import { ErrorBanner, LoadingState } from "../components/EmptyState";
import { useApp } from "../context/AppContext";
import { Language, SettingsData } from "../types";

export const SettingsPage: React.FC = () => {
  const { setLanguage, refreshHealth, refreshActivity } = useApp();
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purging, setPurging] = useState(false);

  const loadSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getSettings();
      setSettings(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleLanguageChange = async (lang: Language) => {
    setSaving(true);
    setSavedMsg(null);
    try {
      await setLanguage(lang);
      const updated = await api.getSettings();
      setSettings(updated);
      setSavedMsg(`Preferred language updated to ${lang}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update language.");
    } finally {
      setSaving(false);
    }
  };

  const handlePurge = async () => {
    setPurging(true);
    try {
      await api.purgeAllData();
      setPurgeOpen(false);
      await loadSettings();
      refreshHealth();
      refreshActivity();
      setSavedMsg("All local investigations and stored evidence files have been deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to purge local data.");
    } finally {
      setPurging(false);
    }
  };

  if (loading) return <LoadingState label="Loading application settings..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadSettings} />;
  if (!settings) return null;

  return (
    <div className="max-w-4xl space-y-6">
      {savedMsg && (
        <div className="rounded-md border border-emerald-700/60 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-300">
          {savedMsg}
        </div>
      )}

      {/* Language & Regional Preferences */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
          <Globe className="w-5 h-5 text-cyberred-500" />
          <h2 className="text-base font-semibold text-white">Language & Regional Preferences</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Preferred Interface & Analysis Language
            </label>
            <select
              value={settings.preferred_language}
              disabled={saving}
              onChange={(e) => handleLanguageChange(e.target.value as Language)}
              className="w-full px-3.5 py-2 text-sm rounded-md bg-obsidian-950 border border-zinc-800 text-white"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi (हिन्दी)</option>
            </select>
          </div>
          <div className="text-xs text-zinc-400">
            Default reporting guidance prioritizes <strong className="text-zinc-200">{settings.region}</strong> official
            channels (NCRP / 1930, Sanchar Saathi Chakshu, RBI CMS, CERT-In).
          </div>
        </div>
      </section>

      {/* Application & AI Engine Information */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
          <Server className="w-5 h-5 text-zinc-400" />
          <h2 className="text-base font-semibold text-white">Application & Architecture Information</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="rounded border border-zinc-800 bg-obsidian-950/60 p-3.5 space-y-1">
            <div className="text-zinc-500">Platform Version</div>
            <div className="font-mono text-zinc-100">
              {settings.app_name} v{settings.app_version}
            </div>
          </div>
          <div className="rounded border border-zinc-800 bg-obsidian-950/60 p-3.5 space-y-1">
            <div className="text-zinc-500">Database Backend</div>
            <div className="font-mono text-zinc-100 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-zinc-400" />
              {settings.database_backend} (SQLAlchemy ORM)
            </div>
          </div>
          <div className="rounded border border-zinc-800 bg-obsidian-950/60 p-3.5 space-y-1">
            <div className="text-zinc-500">Gemini AI Configuration</div>
            <div className="font-mono">
              {settings.ai_configured ? (
                <span className="text-emerald-400">Configured on Backend ({settings.ai_model})</span>
              ) : (
                <span className="text-amber-400">Not Configured (Set GEMINI_API_KEY in backend/.env)</span>
              )}
            </div>
          </div>
          <div className="rounded border border-zinc-800 bg-obsidian-950/60 p-3.5 space-y-1">
            <div className="text-zinc-500">Upload Security Limits</div>
            <div className="font-mono text-zinc-100">
              Max {settings.max_files_per_investigation} files · {settings.max_file_size_mb} MB/file ·{" "}
              {settings.max_total_upload_mb} MB total
            </div>
          </div>
        </div>
      </section>

      {/* Privacy Information */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
          <Lock className="w-5 h-5 text-cyberred-500" />
          <h2 className="text-base font-semibold text-white">Privacy & Security Architecture</h2>
        </div>
        <ul className="text-xs text-zinc-300 space-y-2 list-disc pl-5 leading-relaxed">
          <li>The Gemini API key is stored strictly in backend environment variables and is never exposed to the browser.</li>
          <li>Uploaded evidence files are stored on the backend with randomized UUID filenames and are never executed or served publicly.</li>
          <li>CYBERESQ-AI never automatically visits suspicious URLs or opens attachments externally.</li>
          <li>Uploaded text, emails, documents, images, and audio are framed as untrusted data to defend against prompt injection.</li>
        </ul>
      </section>

      {/* Data Management */}
      <section className="rounded-lg border border-cyberred-900/60 bg-obsidian-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">Local Data Management</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Currently storing <strong className="text-zinc-200">{settings.total_investigations_stored}</strong>{" "}
              investigation(s) in the local database.
            </p>
          </div>
          <button
            type="button"
            disabled={settings.total_investigations_stored === 0}
            onClick={() => setPurgeOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-cyberred-600 hover:bg-cyberred-500 text-white text-xs font-semibold disabled:opacity-40"
          >
            <Trash2 className="w-4 h-4" />
            Delete All Local Investigations
          </button>
        </div>
      </section>

      <ConfirmModal
        open={purgeOpen}
        title="Purge All Local Investigations"
        message="This will permanently delete every investigation, AI finding, indicator, action item, and uploaded evidence file stored locally. This cannot be undone."
        confirmLabel="Purge All Data"
        loading={purging}
        onCancel={() => setPurgeOpen(false)}
        onConfirm={handlePurge}
      />
    </div>
  );
};
