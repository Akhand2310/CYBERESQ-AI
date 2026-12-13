import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Lock, Shield } from "lucide-react";
import { api } from "../api/client";
import { ErrorBanner, LoadingState } from "../components/EmptyState";
import { RiskBadge } from "../components/RiskBadge";
import { SharedReportData } from "../types";

export const SharedReportPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [report, setReport] = useState<SharedReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api
      .getSharedReport(token)
      .then(setReport)
      .catch((err) => setError(err instanceof Error ? err.message : "Shared report unavailable."))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-obsidian-950 p-6 max-w-3xl mx-auto">
        <LoadingState label="Loading shared redacted report..." />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="min-h-screen bg-obsidian-950 p-6 max-w-3xl mx-auto">
        <ErrorBanner message={error || "Shared report not found or sharing was revoked."} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-obsidian-950 text-zinc-100 p-4 sm:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-6 h-6 text-cyberred-500" />
            <span className="font-bold tracking-wider text-white">
              CYBERESQ<span className="text-cyberred-500">-AI</span>
            </span>
          </div>
          <span className="text-xs font-mono text-zinc-400">{report.case_number}</span>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-obsidian-900 p-4 flex items-center gap-3 text-xs text-zinc-300">
          <Lock className="w-4 h-4 text-cyberred-400 shrink-0" />
          <span>{report.privacy_notice}</span>
        </div>

        <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <RiskBadge level={report.risk_level} />
            {report.risk_score !== null && (
              <span className="text-xs font-mono text-zinc-400">Score: {report.risk_score}/100</span>
            )}
            <span className="text-xs text-zinc-500">· {report.incident_classification || "Unclassified"}</span>
          </div>
          <h1 className="text-xl font-bold text-white">{report.title}</h1>
          {report.ai_analysis.investigation_summary && (
            <div className="space-y-1">
              <h2 className="text-xs font-semibold uppercase text-zinc-400">AI Summary</h2>
              <p className="text-sm text-zinc-200 leading-relaxed">
                {report.ai_analysis.investigation_summary}
              </p>
            </div>
          )}
          {report.ai_analysis.risk_explanation && (
            <div className="space-y-1">
              <h2 className="text-xs font-semibold uppercase text-zinc-400">Risk Assessment Rationale</h2>
              <p className="text-sm text-zinc-300 leading-relaxed">{report.ai_analysis.risk_explanation}</p>
            </div>
          )}
        </section>

        <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-6 space-y-3">
          <h2 className="text-sm font-semibold text-white">Recommended Actions</h2>
          <div className="space-y-2">
            {report.actions.map((act, idx) => (
              <div key={idx} className="rounded border border-zinc-800 bg-obsidian-950/60 p-3 text-xs">
                <div className="font-semibold text-zinc-100">
                  [{act.tier.toUpperCase()}] {act.title}
                </div>
                <p className="text-zinc-400 mt-1">{act.description}</p>
              </div>
            ))}
          </div>
        </section>

        {report.ai_analysis.limitations_and_uncertainty && (
          <p className="text-xs text-zinc-500 leading-relaxed">
            {report.ai_analysis.limitations_and_uncertainty}
          </p>
        )}
      </div>
    </div>
  );
};
