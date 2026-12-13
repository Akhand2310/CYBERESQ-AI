import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { api } from "../api/client";
import { ErrorBanner, LoadingState } from "../components/EmptyState";
import { InvestigationDetail } from "../types";

export const ReportPrintView: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [inv, setInv] = useState<InvestigationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api
      .getInvestigation(id)
      .then(setInv)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load report."))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <LoadingState label="Preparing printable report..." />;
  if (error) return <ErrorBanner message={error} />;
  if (!inv) return null;

  const ai = inv.ai_analysis;

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3 no-print">
        <Link
          to={`/investigations/${inv.id}`}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Case Dossier
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => api.downloadPdfReport(inv.id, inv.case_number)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-cyberred-600 hover:bg-cyberred-500 text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-zinc-700 bg-obsidian-800 hover:bg-obsidian-700 text-zinc-200 text-xs font-medium"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Report
          </button>
        </div>
      </div>

      <article className="print-container bg-white text-zinc-900 rounded-lg border border-zinc-300 p-8 space-y-6">
        <header className="border-b-2 border-red-600 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold tracking-widest text-red-700 uppercase">
              CYBERESQ-AI Investigation Dossier
            </p>
            <h1 className="text-2xl font-bold text-zinc-900 mt-1">{inv.title}</h1>
          </div>
          <div className="text-xs font-mono text-zinc-600 sm:text-right">
            <div>Case: {inv.case_number}</div>
            <div>Status: {inv.status} · AI: {inv.ai_status}</div>
            <div>Generated: {new Date().toLocaleString()}</div>
          </div>
        </header>

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-zinc-100 p-4 rounded border border-zinc-200 text-xs">
          <div>
            <div className="text-zinc-500">Classification (AI)</div>
            <div className="font-semibold text-zinc-900">
              {inv.incident_classification || inv.user_selected_category || "Unclassified"}
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Risk Level</div>
            <div className="font-bold text-red-700">{inv.risk_level || "Not Assessed"}</div>
          </div>
          <div>
            <div className="text-zinc-500">Risk Score</div>
            <div className="font-mono font-semibold text-zinc-900">
              {inv.risk_score !== null ? `${inv.risk_score}/100` : "N/A"}
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Confidence</div>
            <div className="font-semibold text-zinc-900">{inv.confidence_level || "N/A"}</div>
          </div>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-red-800">
            1. User-Submitted Description (Direct Evidence)
          </h2>
          <p className="text-sm text-zinc-800 whitespace-pre-wrap leading-relaxed">{inv.description}</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-red-800">
            2. AI Findings [AI-Generated Interpretation]
          </h2>
          {ai && ai.status === "Completed" ? (
            <div className="space-y-2 text-sm text-zinc-800">
              <p>
                <strong>Summary:</strong> {ai.investigation_summary}
              </p>
              <p>
                <strong>Risk Explanation:</strong> {ai.risk_explanation}
              </p>
              {ai.suspicious_patterns.length > 0 && (
                <div>
                  <strong>Suspicious Patterns:</strong>
                  <ul className="list-disc pl-5 mt-1 space-y-0.5">
                    {ai.suspicious_patterns.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-zinc-600">{ai?.error_message || "AI analysis unavailable."}</p>
          )}
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-red-800">
            3. Extracted Indicators (Unverified)
          </h2>
          {inv.indicators.length === 0 ? (
            <p className="text-sm text-zinc-600">No indicators extracted.</p>
          ) : (
            <table className="w-full text-xs border-collapse border border-zinc-300">
              <thead>
                <tr className="bg-zinc-100">
                  <th className="border border-zinc-300 p-2 text-left">Type</th>
                  <th className="border border-zinc-300 p-2 text-left">Value</th>
                  <th className="border border-zinc-300 p-2 text-left">Origin</th>
                </tr>
              </thead>
              <tbody>
                {inv.indicators.map((ind) => (
                  <tr key={ind.id}>
                    <td className="border border-zinc-300 p-2 font-mono uppercase">{ind.indicator_type}</td>
                    <td className="border border-zinc-300 p-2 font-mono break-all">{ind.value}</td>
                    <td className="border border-zinc-300 p-2">{ind.source_origin}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-red-800">4. Recommended Actions</h2>
          <ul className="list-disc pl-5 text-sm text-zinc-800 space-y-1">
            {inv.actions.map((act) => (
              <li key={act.id}>
                <strong>[{act.tier.toUpperCase()}] {act.title}:</strong> {act.description}{" "}
                {act.official_url && <span className="font-mono text-xs">({act.official_url})</span>}
              </li>
            ))}
          </ul>
        </section>

        <footer className="border-t border-zinc-300 pt-4 text-xs text-zinc-600 space-y-1">
          <p className="font-semibold">Verification Limitations & Transparency Notice</p>
          <p>
            {ai?.limitations_and_uncertainty ||
              "CYBERESQ-AI does not visit suspicious URLs or execute uploaded files. AI outputs are probabilistic safety guidance and not forensic proof."}
          </p>
        </footer>
      </article>
    </div>
  );
};
