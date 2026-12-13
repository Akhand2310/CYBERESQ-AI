import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ExternalLink, PhoneCall, ShieldCheck } from "lucide-react";
import { api } from "../api/client";
import { EmptyState, ErrorBanner, LoadingState } from "../components/EmptyState";
import { ProvenanceBadge, RiskBadge } from "../components/RiskBadge";
import { useApp } from "../context/AppContext";
import { ActionCenterResponse } from "../types";

export const ActionCenterPage: React.FC = () => {
  const { refreshActivity } = useApp();
  const [data, setData] = useState<ActionCenterResponse | null>(null);
  const [filter, setFilter] = useState<"all" | "pending" | "completed">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getActionCenter();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load action center.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleAction = async (id: string, nextStatus: "pending" | "completed") => {
    if (!data) return;
    try {
      const updated = await api.updateActionStatus(id, nextStatus);
      setData({
        ...data,
        actions: data.actions.map((a) => (a.id === id ? { ...a, status: updated.status } : a)),
      });
      refreshActivity();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update action status.");
    }
  };

  if (loading) return <LoadingState label="Loading action checklist and verified resources..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadData} />;
  if (!data) return null;

  const filteredActions = data.actions.filter((a) => {
    if (filter === "all") return true;
    return a.status === filter;
  });

  return (
    <div className="space-y-6">
      {/* Actionable Checklist */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-cyberred-500" />
              Safety Action Checklist
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Practical steps derived from your investigations. Verify bank or account actions only via official apps.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs bg-obsidian-950 p-1 rounded border border-zinc-800">
            {(["all", "pending", "completed"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1 rounded capitalize ${
                  filter === tab ? "bg-obsidian-800 text-white font-semibold" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {filteredActions.length === 0 ? (
          <EmptyState
            title="No Action Items Found"
            description="Submit an investigation to receive tailored immediate, follow-up, and reporting recommendations."
          />
        ) : (
          <div className="space-y-2.5">
            {filteredActions.map((act) => (
              <div
                key={act.id}
                className={`rounded-md border p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                  act.status === "completed"
                    ? "border-emerald-800/40 bg-emerald-950/15"
                    : "border-zinc-800 bg-obsidian-950/60"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/investigations/${act.investigation_id}`}
                      className="text-xs font-mono text-cyberred-400 hover:underline"
                    >
                      {act.case_number}
                    </Link>
                    <RiskBadge level={act.risk_level} />
                    <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-obsidian-800 text-zinc-300 border border-zinc-700">
                      {act.tier.replace("_", " ")}
                    </span>
                    <ProvenanceBadge origin={act.source_origin} />
                  </div>
                  <h3 className="text-sm font-semibold text-white">{act.title}</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">{act.description}</p>
                  {act.official_url && (
                    <a
                      href={act.official_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:underline pt-0.5"
                    >
                      Open Official Portal ({act.official_url}) <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => toggleAction(act.id, act.status === "completed" ? "pending" : "completed")}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border ${
                    act.status === "completed"
                      ? "border-emerald-600/60 bg-emerald-950/60 text-emerald-300"
                      : "border-zinc-700 bg-obsidian-800 hover:bg-obsidian-700 text-zinc-200"
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {act.status === "completed" ? "Completed" : "Mark Complete"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Verified Official Resources (India Prioritized) */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5 space-y-4">
        <div className="border-b border-zinc-800 pb-3">
          <h2 className="text-base font-semibold text-white">Verified Official Reporting & Safety Portals</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Prioritising verified Indian government & regulatory portals, along with international channels.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.official_resources.map((res) => (
            <div key={res.id} className="rounded-md border border-zinc-800 bg-obsidian-950/70 p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-cyberred-950/60 text-cyberred-300 border border-cyberred-800/50">
                    {res.region}
                  </span>
                  <ProvenanceBadge origin="verified_official_source" />
                </div>
                <h3 className="text-sm font-semibold text-white">{res.name}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{res.description}</p>
                <p className="text-xs text-zinc-300">
                  <strong className="text-zinc-200">When to use:</strong> {res.when_to_use}
                </p>
              </div>

              <div className="pt-3 border-t border-zinc-800 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:underline"
                  >
                    {res.url} <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  {res.helpline && (
                    <span className="inline-flex items-center gap-1 text-xs font-mono px-2 py-0.5 rounded bg-obsidian-800 border border-zinc-700 text-amber-300">
                      <PhoneCall className="w-3 h-3" /> Helpline: {res.helpline}
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-zinc-500">
                  Source: {res.verified_source} · URL Verified: {res.verified_date}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
