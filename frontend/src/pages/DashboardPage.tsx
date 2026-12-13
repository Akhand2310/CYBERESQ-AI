import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSearch,
  Info,
  PlusCircle,
  ShieldAlert,
} from "lucide-react";
import { api } from "../api/client";
import { EmptyState, ErrorBanner, LoadingState } from "../components/EmptyState";
import { AIStatusBadge, RiskBadge, StatusBadge } from "../components/RiskBadge";
import { useApp } from "../context/AppContext";
import { DashboardStats } from "../types";

export const DashboardPage: React.FC = () => {
  const { t, refreshActivity } = useApp();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getDashboard();
      setStats(data);
      refreshActivity();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard statistics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <LoadingState label="Loading dashboard metrics from database..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadDashboard} />;
  if (!stats) return null;

  const totalCategoryCount = Object.values(stats.category_distribution).reduce((a, b) => a + b, 0) || 1;
  const riskEntries = [
    { label: "Critical", count: stats.risk_distribution.Critical || 0, bar: "bg-cyberred-600" },
    { label: "High", count: stats.risk_distribution.High || 0, bar: "bg-orange-500" },
    { label: "Medium", count: stats.risk_distribution.Medium || 0, bar: "bg-amber-500" },
    { label: "Low", count: stats.risk_distribution.Low || 0, bar: "bg-emerald-500" },
    { label: "Unassessed", count: stats.risk_distribution.Unassessed || 0, bar: "bg-zinc-600" },
  ];

  return (
    <div className="space-y-6">
      {/* Honest AI Configuration Banner */}
      {!stats.ai_configured && (
        <div className="rounded-lg border border-amber-700/50 bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-zinc-300 leading-relaxed">
              <span className="font-semibold text-amber-300">Gemini API Key Not Configured on Backend:</span>{" "}
              You can still submit evidence, store cases, extract indicators deterministically, and generate reports,
              but AI classification requires setting <code className="font-mono text-amber-200">GEMINI_API_KEY</code> in{" "}
              <code className="font-mono text-amber-200">backend/.env</code>.
            </div>
          </div>
          <Link
            to="/help"
            className="px-3 py-1.5 rounded text-xs font-medium bg-obsidian-800 border border-zinc-700 text-zinc-200 hover:bg-obsidian-700 shrink-0 text-center"
          >
            Setup Guide
          </Link>
        </div>
      )}

      {/* Sample vs Real Data Transparency Indicator */}
      {stats.sample_count > 0 && (
        <div className="rounded-lg border border-zinc-800 bg-obsidian-900 px-4 py-2.5 flex items-center justify-between text-xs text-zinc-400">
          <span>
            Database composition: <strong className="text-zinc-200">{stats.real_count}</strong> user investigation(s)
            and <strong className="text-amber-300">{stats.sample_count}</strong> labeled sample record(s).
          </span>
        </div>
      )}

      {/* Quick Action Command Strip */}
      <div className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">Cybersecurity Incident Triage</h2>
          <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
            Submit suspicious emails, payment requests, screenshots, documents, or voice recordings to extract
            indicators, assess risk with Gemini AI, and generate a practical safety action plan.
          </p>
        </div>
        <Link
          to="/investigations/new"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-cyberred-600 hover:bg-cyberred-500 text-white text-sm font-semibold transition-colors shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          {t("quickInvestigate")}
        </Link>
      </div>

      {/* KPI Metrics Row (Genuine DB Counts Only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-lg border border-zinc-800 bg-obsidian-900 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>{t("totalInvestigations")}</span>
            <FileSearch className="w-4 h-4 text-zinc-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white font-mono">{stats.total_investigations}</div>
          <div className="mt-1 text-[11px] text-zinc-500">Stored in SQL database</div>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-obsidian-900 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>{t("highRiskCases")}</span>
            <ShieldAlert className="w-4 h-4 text-cyberred-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-cyberred-400 font-mono">
            {stats.high_risk_investigations}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">Assessed High or Critical</div>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-obsidian-900 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>{t("resolvedCases")}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400 font-mono">
            {stats.resolved_investigations}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">Marked resolved by analyst</div>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-obsidian-900 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>{t("pendingCases")}</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-300 font-mono">
            {stats.pending_investigations}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            Status: Pending ({stats.under_review_investigations} under review)
          </div>
        </div>
      </div>

      {/* Empty State vs Populated Distributions */}
      {stats.total_investigations === 0 ? (
        <EmptyState
          title={t("noInvestigationsTitle")}
          description={t("noInvestigationsBody")}
          action={
            <Link
              to="/investigations/new"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-cyberred-600 hover:bg-cyberred-500 text-white text-sm font-semibold"
            >
              <PlusCircle className="w-4 h-4" />
              Start First Investigation
            </Link>
          }
        />
      ) : (
        <>
          {/* Distributions Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Threat Category Distribution</h3>
              <div className="space-y-3">
                {Object.entries(stats.category_distribution)
                  .sort((a, b) => b[1] - a[1])
                  .map(([cat, count]) => {
                    const pct = Math.round((count / totalCategoryCount) * 100);
                    return (
                      <div key={cat} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-300">{cat}</span>
                          <span className="font-mono text-zinc-400">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-obsidian-950 border border-zinc-800 overflow-hidden">
                          <div className="h-full bg-cyberred-600 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-obsidian-900 p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Risk Level Distribution</h3>
              <div className="space-y-3">
                {riskEntries.map((entry) => {
                  const pct = stats.total_investigations
                    ? Math.round((entry.count / stats.total_investigations) * 100)
                    : 0;
                  return (
                    <div key={entry.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300">{entry.label}</span>
                        <span className="font-mono text-zinc-400">
                          {entry.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-obsidian-950 border border-zinc-800 overflow-hidden">
                        <div className={`h-full ${entry.bar} rounded-full`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Recent Investigations & Real Activity */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 rounded-lg border border-zinc-800 bg-obsidian-900 overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Recent Investigations</h3>
                <Link
                  to="/investigations"
                  className="text-xs text-cyberred-400 hover:text-cyberred-300 inline-flex items-center gap-1"
                >
                  View all <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="divide-y divide-zinc-800">
                {stats.recent_investigations.map((inv) => (
                  <Link
                    key={inv.id}
                    to={`/investigations/${inv.id}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3.5 hover:bg-obsidian-850 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-cyberred-400">{inv.case_number}</span>
                        {inv.is_sample_data && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700">
                            SAMPLE
                          </span>
                        )}
                        <span className="text-xs text-zinc-500">
                          {inv.incident_classification || inv.user_selected_category || "Unclassified"}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-zinc-100 truncate mt-0.5">{inv.title}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <RiskBadge level={inv.risk_level} />
                      <StatusBadge status={inv.status} />
                      <AIStatusBadge status={inv.ai_status} />
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-obsidian-900 overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-800 flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyberred-500" />
                <h3 className="text-sm font-semibold text-white">Recent Activity</h3>
              </div>
              <div className="divide-y divide-zinc-800/80 max-h-96 overflow-y-auto">
                {stats.recent_activity.length === 0 ? (
                  <div className="p-5 text-xs text-zinc-500 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" /> No activity logs recorded yet.
                  </div>
                ) : (
                  stats.recent_activity.map((act) => (
                    <div key={act.id} className="px-5 py-3 text-xs">
                      <p className="text-zinc-200 leading-snug">{act.message}</p>
                      <p className="text-[11px] text-zinc-500 font-mono mt-1">
                        {new Date(act.created_at).toLocaleString()}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
