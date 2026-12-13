import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileCheck2, Lock, Printer, Share2 } from "lucide-react";
import { api } from "../api/client";
import { EmptyState, ErrorBanner, LoadingState } from "../components/EmptyState";
import { AIStatusBadge, RiskBadge, StatusBadge } from "../components/RiskBadge";
import { InvestigationSummary } from "../types";

export const ReportsPage: React.FC = () => {
  const [items, setItems] = useState<InvestigationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadReports = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listInvestigations({ sort: "newest" });
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reports.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleDownload = async (inv: InvestigationSummary) => {
    setBusyId(inv.id);
    try {
      await api.downloadPdfReport(inv.id, inv.case_number);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF download failed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-zinc-800 bg-obsidian-900 p-4 flex items-start gap-3 text-xs text-zinc-300">
        <Lock className="w-5 h-5 text-cyberred-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-white">Evidence Privacy Controls:</span> Reports are generated on demand.
          Private uploaded evidence files are never exposed via public URLs, and optional sharing links expose only the
          redacted summary and action plan.
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadReports} />}

      {loading ? (
        <LoadingState label="Loading investigation reports..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FileCheck2 className="w-6 h-6 text-cyberred-500" />}
          title="No Investigation Reports Available"
          description="Create and analyze an investigation first to generate downloadable PDF dossiers and printable summaries."
          action={
            <Link
              to="/investigations/new"
              className="px-4 py-2 rounded-md bg-cyberred-600 hover:bg-cyberred-500 text-white text-xs font-semibold"
            >
              Start Investigation
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((inv) => (
            <div
              key={inv.id}
              className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono text-cyberred-400">{inv.case_number}</span>
                  <div className="flex items-center gap-1.5">
                    <RiskBadge level={inv.risk_level} />
                    <StatusBadge status={inv.status} />
                    <AIStatusBadge status={inv.ai_status} />
                  </div>
                </div>
                <Link
                  to={`/investigations/${inv.id}`}
                  className="block text-sm font-semibold text-white hover:text-cyberred-400"
                >
                  {inv.title}
                </Link>
                <p className="text-xs text-zinc-400 line-clamp-2">{inv.description}</p>
                <div className="text-[11px] text-zinc-500 font-mono flex items-center gap-3">
                  <span>{inv.incident_classification || inv.user_selected_category || "Unclassified"}</span>
                  <span>·</span>
                  <span>{inv.evidence_count} file(s)</span>
                  {inv.is_shared && (
                    <>
                      <span>·</span>
                      <span className="text-emerald-400 inline-flex items-center gap-1">
                        <Share2 className="w-3 h-3" /> Shared Link Active
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-800 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload(inv)}
                  disabled={busyId === inv.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-cyberred-600 hover:bg-cyberred-500 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  {busyId === inv.id ? "Building PDF..." : "Download PDF"}
                </button>
                <Link
                  to={`/reports/${inv.id}/print`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-zinc-700 bg-obsidian-800 hover:bg-obsidian-700 text-xs font-medium text-zinc-200"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Printable View
                </Link>
                <Link
                  to={`/investigations/${inv.id}`}
                  className="ml-auto text-xs text-zinc-400 hover:text-white"
                >
                  Full Dossier →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
