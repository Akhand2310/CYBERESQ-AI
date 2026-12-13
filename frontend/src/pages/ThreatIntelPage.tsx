import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Info, Radar, Search } from "lucide-react";
import { api } from "../api/client";
import { EmptyState, ErrorBanner, LoadingState } from "../components/EmptyState";
import { ProvenanceBadge, RiskBadge } from "../components/RiskBadge";
import { ThreatIntelResponse } from "../types";

export const ThreatIntelPage: React.FC = () => {
  const [data, setData] = useState<ThreatIntelResponse | null>(null);
  const [indicatorType, setIndicatorType] = useState("all");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadIntel = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getThreatIntel({
        indicator_type: indicatorType,
        q: q.trim() || undefined,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load threat intelligence.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIntel();
  }, [indicatorType]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadIntel();
  };

  return (
    <div className="space-y-6">
      {/* Transparency Banner */}
      <div className="rounded-lg border border-zinc-700 bg-obsidian-900 p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs text-zinc-300 leading-relaxed">
          <span className="font-semibold text-white">Local Extracted Observables Only (Unverified Externally):</span>{" "}
          {data?.external_feed_status ||
            "No external live threat-feed APIs are connected. Indicators listed here are extracted strictly from your submitted investigations and are never automatically visited or queried."}
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-lg border border-zinc-800 bg-obsidian-900 p-4 flex flex-col sm:flex-row gap-3">
        <form onSubmit={handleSearch} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter indicators by URL, email, phone, organisation, or keyword..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-md bg-obsidian-950 border border-zinc-800 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-cyberred-600"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 rounded-md bg-obsidian-800 hover:bg-obsidian-700 border border-zinc-700 text-xs font-medium text-zinc-200"
          >
            Filter
          </button>
        </form>

        <select
          value={indicatorType}
          onChange={(e) => setIndicatorType(e.target.value)}
          className="px-3 py-2 text-xs rounded-md bg-obsidian-950 border border-zinc-800 text-zinc-200"
        >
          <option value="all">All Indicator Types</option>
          <option value="url">URLs / Domains</option>
          <option value="email">Email Addresses</option>
          <option value="phone">Phone Numbers</option>
          <option value="organisation">Displayed Organisations</option>
          <option value="keyword">Suspicious Keywords</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadIntel} />}

      {loading ? (
        <LoadingState label="Aggregating extracted observables..." />
      ) : !data || (data.indicators.length === 0 && data.repeated_patterns.length === 0) ? (
        <EmptyState
          icon={<Radar className="w-6 h-6 text-cyberred-500" />}
          title="No Indicators Extracted Yet"
          description="Submit an investigation with suspicious messages, emails, or documents to populate extracted URLs, addresses, phone numbers, and recurring patterns."
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 rounded-lg border border-zinc-800 bg-obsidian-900 overflow-x-auto">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                Extracted Observables ({data.total_unique_indicators})
              </h3>
              <span className="text-[11px] text-zinc-500">Non-clickable safe display</span>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-obsidian-950/60 border-b border-zinc-800 text-zinc-400 uppercase text-[11px]">
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Observable</th>
                  <th className="py-2.5 px-4">Origin</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Related Cases</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {data.indicators.map((ind, idx) => (
                  <tr key={`${ind.indicator_type}-${ind.value}-${idx}`} className="hover:bg-obsidian-850/60">
                    <td className="py-3 px-4 font-mono uppercase text-zinc-400 whitespace-nowrap">
                      {ind.indicator_type}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-100 break-all max-w-xs">{ind.value}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1">
                        {ind.source_origins.map((orig) => (
                          <ProvenanceBadge key={orig} origin={orig} />
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <ProvenanceBadge origin="unverified_source" />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {ind.related_investigations.map((rel) => (
                          <Link
                            key={rel.investigation_id}
                            to={`/investigations/${rel.investigation_id}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-obsidian-800 border border-zinc-700 hover:border-cyberred-600 text-[11px] font-mono text-zinc-200"
                          >
                            {rel.case_number}
                            {rel.risk_level && <RiskBadge level={rel.risk_level} />}
                          </Link>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-obsidian-900 overflow-hidden h-fit">
            <div className="px-5 py-4 border-b border-zinc-800">
              <h3 className="text-sm font-semibold text-white">Repeated Suspicious Patterns</h3>
              <p className="text-[11px] text-zinc-500 mt-0.5">AI-identified tactics across cases</p>
            </div>
            {data.repeated_patterns.length === 0 ? (
              <div className="p-5 text-xs text-zinc-500">No AI-identified patterns recorded yet.</div>
            ) : (
              <div className="divide-y divide-zinc-800">
                {data.repeated_patterns.map((pat, idx) => (
                  <div key={idx} className="p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs text-zinc-200 leading-snug">{pat.pattern}</p>
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-obsidian-800 text-cyberred-400 shrink-0">
                        {pat.occurrence_count}x
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-zinc-500">
                      Cases: {pat.related_cases.join(", ")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
