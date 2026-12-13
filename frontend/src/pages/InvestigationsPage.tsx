import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, FolderSearch, PlusCircle, Search, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { ConfirmModal } from "../components/ConfirmModal";
import { EmptyState, ErrorBanner, LoadingState } from "../components/EmptyState";
import { AIStatusBadge, RiskBadge, StatusBadge } from "../components/RiskBadge";
import { useApp } from "../context/AppContext";
import { INCIDENT_CATEGORIES, InvestigationSummary } from "../types";

export const InvestigationsPage: React.FC = () => {
  const { refreshActivity } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [riskLevel, setRiskLevel] = useState("all");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [aiStatus, setAiStatus] = useState("all");
  const [sort, setSort] = useState("newest");

  const [items, setItems] = useState<InvestigationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<InvestigationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchList = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listInvestigations({
        q: q.trim() || undefined,
        risk_level: riskLevel,
        category,
        status,
        ai_status: aiStatus,
        sort,
      });
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load investigations.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const paramQ = searchParams.get("q") || "";
    if (paramQ !== q) setQ(paramQ);
  }, [searchParams]);

  useEffect(() => {
    fetchList();
  }, [riskLevel, category, status, aiStatus, sort, searchParams]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim()) {
      setSearchParams({ q: q.trim() });
    } else {
      setSearchParams({});
    }
    fetchList();
  };

  const handleStatusUpdate = async (id: string, nextStatus: string) => {
    try {
      const updated = await api.updateInvestigation(id, { status: nextStatus });
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, status: updated.status } : it)));
      refreshActivity();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update investigation status.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteInvestigation(deleteTarget.id);
      setItems((prev) => prev.filter((it) => it.id !== deleteTarget.id));
      setDeleteTarget(null);
      refreshActivity();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete investigation.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter & Search Toolbar */}
      <div className="rounded-lg border border-zinc-800 bg-obsidian-900 p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by case number, title, category, or description..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-md bg-obsidian-950 border border-zinc-800 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-cyberred-600"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 rounded-md bg-obsidian-800 hover:bg-obsidian-700 border border-zinc-700 text-xs font-medium text-zinc-200"
            >
              Search
            </button>
          </form>

          <Link
            to="/investigations/new"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md bg-cyberred-600 hover:bg-cyberred-500 text-white text-xs font-semibold shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            New Investigation
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <select
            value={riskLevel}
            onChange={(e) => setRiskLevel(e.target.value)}
            className="px-3 py-2 text-xs rounded-md bg-obsidian-950 border border-zinc-800 text-zinc-200"
          >
            <option value="all">All Risk Levels</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 text-xs rounded-md bg-obsidian-950 border border-zinc-800 text-zinc-200"
          >
            <option value="all">All Categories</option>
            {INCIDENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 text-xs rounded-md bg-obsidian-950 border border-zinc-800 text-zinc-200"
          >
            <option value="all">All Case Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Under Review">Under Review</option>
            <option value="Resolved">Resolved</option>
          </select>

          <select
            value={aiStatus}
            onChange={(e) => setAiStatus(e.target.value)}
            className="px-3 py-2 text-xs rounded-md bg-obsidian-950 border border-zinc-800 text-zinc-200"
          >
            <option value="all">All AI Statuses</option>
            <option value="Completed">AI: Completed</option>
            <option value="Unavailable">AI: Unavailable</option>
            <option value="Failed">AI: Failed</option>
            <option value="Processing">AI: Processing</option>
            <option value="Not Started">AI: Not Started</option>
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2 text-xs rounded-md bg-obsidian-950 border border-zinc-800 text-zinc-200"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="risk_desc">Sort: Highest Risk First</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchList} />}

      {loading ? (
        <LoadingState label="Querying investigation records..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FolderSearch className="w-6 h-6 text-cyberred-500" />}
          title="No Matching Investigations"
          description="No investigation records matched your current filters, or no investigations have been created yet."
          action={
            <Link
              to="/investigations/new"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-cyberred-600 hover:bg-cyberred-500 text-white text-xs font-semibold"
            >
              <PlusCircle className="w-4 h-4" />
              Create New Investigation
            </Link>
          }
        />
      ) : (
        <div className="rounded-lg border border-zinc-800 bg-obsidian-900 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 bg-obsidian-950/60 text-[11px] uppercase tracking-wider text-zinc-400">
                <th className="py-3 px-4">Case</th>
                <th className="py-3 px-4">Incident</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Risk</th>
                <th className="py-3 px-4">Investigation & AI Status</th>
                <th className="py-3 px-4">Evidence</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800 text-xs">
              {items.map((inv) => (
                <tr key={inv.id} className="hover:bg-obsidian-850/70 transition-colors">
                  <td className="py-3.5 px-4 font-mono text-cyberred-400 whitespace-nowrap">
                    <div>{inv.case_number}</div>
                    <div className="text-[10px] text-zinc-500">
                      {new Date(inv.created_at).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 max-w-xs">
                    <Link
                      to={`/investigations/${inv.id}`}
                      className="font-semibold text-zinc-100 hover:text-cyberred-400 line-clamp-1"
                    >
                      {inv.title}
                    </Link>
                    <p className="text-zinc-500 line-clamp-1 mt-0.5">{inv.description}</p>
                  </td>
                  <td className="py-3.5 px-4 text-zinc-300 whitespace-nowrap">
                    {inv.incident_classification || inv.user_selected_category || "Unclassified"}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <RiskBadge level={inv.risk_level} />
                      {inv.risk_score !== null && (
                        <span className="font-mono text-zinc-400">{inv.risk_score}/100</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={inv.status} />
                      <AIStatusBadge status={inv.ai_status} />
                      <select
                        aria-label={`Change status for ${inv.case_number}`}
                        value={inv.status}
                        onChange={(e) => handleStatusUpdate(inv.id, e.target.value)}
                        className="bg-obsidian-950 border border-zinc-800 rounded px-1.5 py-1 text-[11px] text-zinc-300"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Under Review">Under Review</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-zinc-400 whitespace-nowrap">
                    {inv.evidence_count} file(s) · {inv.indicator_count} IOC(s)
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <Link
                        to={`/investigations/${inv.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-obsidian-800 hover:bg-obsidian-700 border border-zinc-700 text-zinc-200"
                      >
                        Open <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(inv)}
                        className="p-1.5 rounded border border-zinc-800 text-zinc-400 hover:text-cyberred-400 hover:border-cyberred-800"
                        title="Delete investigation"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Investigation Permanently"
        message={
          deleteTarget
            ? `Delete ${deleteTarget.case_number} ("${deleteTarget.title}")? This removes the case, AI findings, indicators, and all stored evidence files from disk.`
            : ""
        }
        confirmLabel="Delete Investigation"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
};
