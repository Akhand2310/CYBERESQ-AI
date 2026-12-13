import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  HelpCircle,
  Loader2,
  Printer,
  RefreshCw,
  Share2,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { api } from "../api/client";
import { ConfirmModal } from "../components/ConfirmModal";
import { ErrorBanner, LoadingState } from "../components/EmptyState";
import { AIStatusBadge, ProvenanceBadge, RiskBadge, StatusBadge } from "../components/RiskBadge";
import { useApp } from "../context/AppContext";
import { InvestigationDetail } from "../types";

export const InvestigationDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { refreshActivity } = useApp();

  const [inv, setInv] = useState<InvestigationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const loadDetail = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getInvestigation(id);
      setInv(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load investigation.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const handleStatusChange = async (nextStatus: string) => {
    if (!inv) return;
    try {
      const updated = await api.updateInvestigation(inv.id, { status: nextStatus });
      setInv(updated);
      refreshActivity();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status.");
    }
  };

  const handleReanalyze = async () => {
    if (!inv) return;
    setReanalyzing(true);
    setError(null);
    try {
      const updated = await api.reanalyzeInvestigation(inv.id, inv.preferred_language);
      setInv(updated);
      refreshActivity();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to re-run analysis.");
    } finally {
      setReanalyzing(false);
    }
  };

  const handleActionToggle = async (actionId: string, nextStatus: "pending" | "completed" | "dismissed") => {
    if (!inv) return;
    try {
      const updatedAct = await api.updateActionStatus(actionId, nextStatus);
      setInv({
        ...inv,
        actions: inv.actions.map((a) => (a.id === actionId ? updatedAct : a)),
      });
      refreshActivity();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update action.");
    }
  };

  const handleDownloadPdf = async () => {
    if (!inv) return;
    setDownloadingPdf(true);
    try {
      await api.downloadPdfReport(inv.id, inv.case_number);
      refreshActivity();
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF generation failed.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleShareToggle = async (enable: boolean) => {
    if (!inv) return;
    setShareBusy(true);
    try {
      const res = await api.toggleReportShare(inv.id, enable);
      setInv({ ...inv, is_shared: res.is_shared, share_token: res.share_token });
      refreshActivity();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update sharing state.");
    } finally {
      setShareBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!inv) return;
    setDeleting(true);
    try {
      await api.deleteInvestigation(inv.id);
      refreshActivity();
      navigate("/investigations");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete investigation.");
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState label="Loading investigation dossier..." />;
  if (error && !inv) return <ErrorBanner message={error} onRetry={loadDetail} />;
  if (!inv) return null;

  const ai = inv.ai_analysis;
  const shareUrl = inv.share_token ? `${window.location.origin}/shared/${inv.share_token}` : "";

  const immediateActions = inv.actions.filter((a) => a.tier === "immediate");
  const followUpActions = inv.actions.filter((a) => a.tier === "follow_up");
  const reportingActions = inv.actions.filter((a) => a.tier === "reporting");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/investigations"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Investigations
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReanalyze}
            disabled={reanalyzing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-700 bg-obsidian-800 hover:bg-obsidian-700 text-xs font-medium text-zinc-200 disabled:opacity-50"
          >
            {reanalyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Re-run AI Analysis
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-cyberred-600 hover:bg-cyberred-500 text-xs font-semibold text-white disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingPdf ? "Generating PDF..." : "Download PDF"}
          </button>

          <Link
            to={`/reports/${inv.id}/print`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-700 bg-obsidian-800 hover:bg-obsidian-700 text-xs font-medium text-zinc-200"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Dossier
          </Link>

          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-cyberred-900/70 bg-cyberred-950/30 hover:bg-cyberred-950/60 text-xs font-medium text-cyberred-300"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      {/* 1. Incident Overview Header */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-cyberred-950/60 text-cyberred-400 border border-cyberred-800/50">
                {inv.case_number}
              </span>
              <StatusBadge status={inv.status} />
              <AIStatusBadge status={inv.ai_status} />
              <RiskBadge level={inv.risk_level} />
              <span className="text-xs text-zinc-500 font-mono">Language: {inv.preferred_language}</span>
            </div>
            <h2 className="text-xl font-bold text-white">{inv.title}</h2>
            <p className="text-xs text-zinc-400">
              Classification:{" "}
              <span className="text-zinc-200 font-medium">
                {inv.incident_classification || inv.user_selected_category || "Unclassified"}
              </span>{" "}
              · Confidence:{" "}
              <span className="text-zinc-200 font-medium">{inv.confidence_level || "N/A"}</span> ·{" "}
              {inv.analyzed_at
                ? `Analyzed ${new Date(inv.analyzed_at).toLocaleString()}`
                : `Submitted ${new Date(inv.created_at).toLocaleString()}`}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <label className="text-xs text-zinc-400">Investigation Status:</label>
              <select
                value={inv.status}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded bg-obsidian-950 border border-zinc-700 text-zinc-200"
              >
                <option value="Pending">Pending</option>
                <option value="Under Review">Under Review</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>

            {inv.risk_score !== null && (
              <div className="w-48">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-zinc-400">AI Risk Score</span>
                  <span className="font-mono font-bold text-white">{inv.risk_score} / 100</span>
                </div>
                <div className="h-2 rounded-full bg-obsidian-950 border border-zinc-800 overflow-hidden">
                  <div
                    className={`h-full ${
                      inv.risk_score >= 80
                        ? "bg-cyberred-600"
                        : inv.risk_score >= 60
                        ? "bg-orange-500"
                        : inv.risk_score >= 35
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                    }`}
                    style={{ width: `${inv.risk_score}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Shareable Report Controls (Privacy-preserving) */}
        <div className="pt-4 border-t border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-zinc-400">
            <Share2 className="w-4 h-4 text-zinc-500 shrink-0" />
            <span>
              {inv.is_shared
                ? "Read-only summary sharing enabled (raw uploaded files remain private)."
                : "Report sharing is disabled by default. Private evidence is never exposed publicly."}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {inv.is_shared && shareUrl && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(shareUrl);
                  setCopiedShare(true);
                  setTimeout(() => setCopiedShare(false), 2000);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-zinc-700 bg-obsidian-950 text-zinc-200 hover:bg-obsidian-800"
              >
                <Copy className="w-3 h-3" />
                {copiedShare ? "Copied Link" : "Copy Share Link"}
              </button>
            )}
            <button
              type="button"
              disabled={shareBusy}
              onClick={() => handleShareToggle(!inv.is_shared)}
              className="px-2.5 py-1 rounded border border-zinc-700 bg-obsidian-800 hover:bg-obsidian-700 text-zinc-200"
            >
              {inv.is_shared ? "Revoke Share Link" : "Create Redacted Share Link"}
            </button>
          </div>
        </div>
      </section>

      {/* 2. AI Findings Section */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-cyberred-500" />
            <h3 className="text-base font-semibold text-white">AI Investigation Findings</h3>
          </div>
          <ProvenanceBadge origin="ai_inferred" />
        </div>

        {!ai || ai.status === "Unavailable" || ai.status === "Failed" || ai.status === "Not Started" ? (
          <div className="rounded-md border border-amber-700/50 bg-amber-950/30 p-4 flex items-start gap-3 text-xs text-zinc-200">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-amber-300">
                {ai?.status === "Unavailable" ? "Gemini AI Service Unavailable" : "AI Analysis Could Not Complete"}
              </p>
              <p className="text-zinc-300 leading-relaxed">
                {ai?.error_message ||
                  "AI findings are not available for this investigation. Deterministic indicator extraction and baseline safety guidance are still shown below."}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {!ai.raw_json_valid && ai.error_message && (
              <div className="rounded border border-amber-700/50 bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-200">
                {ai.error_message}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-md border border-zinc-800 bg-obsidian-950/60 p-4 space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Investigation Summary (AI-Generated)
                </h4>
                <p className="text-sm text-zinc-200 leading-relaxed">{ai.investigation_summary}</p>
              </div>
              <div className="rounded-md border border-zinc-800 bg-obsidian-950/60 p-4 space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Risk Assessment Rationale (AI-Generated)
                </h4>
                <p className="text-sm text-zinc-200 leading-relaxed">{ai.risk_explanation}</p>
              </div>
            </div>

            {ai.suspicious_patterns.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                  Suspicious Patterns Detected
                </h4>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {ai.suspicious_patterns.map((pat, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded border border-zinc-800 bg-obsidian-950/60 px-3 py-2 text-xs text-zinc-200"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-cyberred-500 mt-1.5 shrink-0" />
                      <span>{pat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {ai.evidence_supporting_findings.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                  Evidence Supporting Each Finding
                </h4>
                <div className="space-y-2.5">
                  {ai.evidence_supporting_findings.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded border border-zinc-800 bg-obsidian-950/60 p-3.5 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{item.finding}</span>
                        <ProvenanceBadge origin={item.provenance} />
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">{item.supporting_observation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Unverified Info & Limitations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
              <div className="rounded-md border border-zinc-800 bg-obsidian-950/70 p-4 space-y-2">
                <h4 className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4" />
                  Information That Could Not Be Verified
                </h4>
                {ai.unverified_information.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-zinc-300 list-disc pl-4">
                    {ai.unverified_information.map((u, i) => (
                      <li key={i}>{u}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-zinc-500">No unverified claims itemized.</p>
                )}
              </div>

              <div className="rounded-md border border-zinc-800 bg-obsidian-950/70 p-4 space-y-2">
                <h4 className="text-xs font-semibold text-zinc-300">Analytical Limitations & Uncertainty</h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {ai.limitations_and_uncertainty ||
                    "AI findings are probabilistic guidance derived only from user-submitted content. Domain ownership, live web behaviour, and sender infrastructure were not externally verified."}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 3. Extracted Indicators (Never auto-linked as clickable malicious URLs) */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-white">Extracted Indicators</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Observables are displayed as non-clickable text for safety and are marked unverified unless checked externally.
            </p>
          </div>
          <ProvenanceBadge origin="unverified" />
        </div>

        {inv.indicators.length === 0 ? (
          <p className="text-xs text-zinc-500">No URLs, emails, phone numbers, or indicators were extracted.</p>
        ) : (
          <div className="overflow-x-auto border border-zinc-800 rounded-md">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-obsidian-950 border-b border-zinc-800 text-zinc-400 uppercase text-[11px]">
                  <th className="py-2.5 px-3.5">Type</th>
                  <th className="py-2.5 px-3.5">Observed Value</th>
                  <th className="py-2.5 px-3.5">Context & Provenance</th>
                  <th className="py-2.5 px-3.5">Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {inv.indicators.map((ind) => (
                  <tr key={ind.id}>
                    <td className="py-2.5 px-3.5 font-mono uppercase text-zinc-400">{ind.indicator_type}</td>
                    <td className="py-2.5 px-3.5 font-mono text-zinc-100 break-all">{ind.value}</td>
                    <td className="py-2.5 px-3.5 space-y-1">
                      <ProvenanceBadge origin={ind.source_origin} />
                      {ind.context_note && <p className="text-[11px] text-zinc-400">{ind.context_note}</p>}
                    </td>
                    <td className="py-2.5 px-3.5">
                      <ProvenanceBadge origin="unverified_source" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 4. Action Plan */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
          <ShieldCheck className="w-5 h-5 text-cyberred-500" />
          <h3 className="text-base font-semibold text-white">Recommended Safety Action Plan</h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {[
            { title: "Immediate Actions", subtitle: "Reduce immediate exposure", list: immediateActions },
            { title: "Follow-Up Actions", subtitle: "Secure accounts & preserve evidence", list: followUpActions },
            { title: "Official Reporting", subtitle: "Report through verified channels", list: reportingActions },
          ].map((col) => (
            <div key={col.title} className="rounded-md border border-zinc-800 bg-obsidian-950/60 p-4 space-y-3">
              <div>
                <h4 className="text-sm font-semibold text-white">{col.title}</h4>
                <p className="text-[11px] text-zinc-500">{col.subtitle}</p>
              </div>
              {col.list.length === 0 ? (
                <p className="text-xs text-zinc-500">No items in this tier.</p>
              ) : (
                <div className="space-y-2.5">
                  {col.list.map((act) => (
                    <div
                      key={act.id}
                      className={`rounded border p-3 space-y-2 ${
                        act.status === "completed"
                          ? "border-emerald-800/50 bg-emerald-950/20"
                          : "border-zinc-800 bg-obsidian-900"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-100">{act.title}</span>
                        <button
                          type="button"
                          onClick={() =>
                            handleActionToggle(act.id, act.status === "completed" ? "pending" : "completed")
                          }
                          className={`shrink-0 text-[11px] px-2 py-0.5 rounded border inline-flex items-center gap-1 ${
                            act.status === "completed"
                              ? "border-emerald-600/60 text-emerald-300 bg-emerald-950/60"
                              : "border-zinc-700 text-zinc-400 hover:text-white"
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {act.status === "completed" ? "Done" : "Mark Done"}
                        </button>
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">{act.description}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <ProvenanceBadge origin={act.source_origin} />
                        {act.official_url && (
                          <a
                            href={act.official_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-emerald-300 hover:underline"
                          >
                            Official Portal <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      {act.verified_source_name && (
                        <p className="text-[10px] text-zinc-500">
                          Source: {act.verified_source_name}
                          {act.verified_date ? ` (Verified ${act.verified_date})` : ""}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 5. Evidence Viewer */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-zinc-400" />
            <h3 className="text-base font-semibold text-white">Submitted Evidence Viewer</h3>
          </div>
          <ProvenanceBadge origin="evidence_direct" />
        </div>

        <div className="rounded-md border border-zinc-800 bg-obsidian-950/70 p-4 space-y-1.5">
          <div className="text-xs font-semibold text-zinc-400">Incident Description (User Submitted)</div>
          <p className="text-sm text-zinc-200 whitespace-pre-wrap leading-relaxed">{inv.description}</p>
        </div>

        {inv.evidence_items.length > 0 && (
          <div className="space-y-3">
            {inv.evidence_items.map((ev) => (
              <div key={ev.id} className="rounded-md border border-zinc-800 bg-obsidian-950/70 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-white">{ev.original_filename}</span>
                    <span className="ml-2 text-[11px] font-mono text-zinc-500">
                      {ev.evidence_type.toUpperCase()} · {(ev.file_size_bytes / 1024).toFixed(1)} KB ·{" "}
                      {ev.extraction_status}
                    </span>
                  </div>
                  {ev.sha256_hash && (
                    <span className="text-[10px] font-mono text-zinc-500">
                      SHA-256: {ev.sha256_hash.slice(0, 20)}...
                    </span>
                  )}
                </div>
                {ev.extraction_notes && <p className="text-xs text-zinc-400">{ev.extraction_notes}</p>}
                {ev.extracted_text && (
                  <pre className="mt-2 p-3 rounded bg-obsidian-900 border border-zinc-800 text-[11px] font-mono text-zinc-300 max-h-56 overflow-y-auto whitespace-pre-wrap">
                    {ev.extracted_text}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmModal
        open={deleteOpen}
        title="Delete Investigation Permanently"
        message={`Delete ${inv.case_number} and all stored evidence files from disk? This action cannot be undone.`}
        confirmLabel="Delete Investigation"
        loading={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
};
