import React from "react";
import { AIStatus, InvestigationStatus, RiskLevel } from "../types";

export const RiskBadge: React.FC<{ level: RiskLevel | string | null | undefined }> = ({ level }) => {
  const styles: Record<string, string> = {
    Critical: "bg-cyberred-950/90 text-cyberred-400 border-cyberred-600/60",
    High: "bg-orange-950/80 text-orange-300 border-orange-600/50",
    Medium: "bg-amber-950/70 text-amber-300 border-amber-600/40",
    Low: "bg-emerald-950/70 text-emerald-300 border-emerald-600/40",
  };
  const cls = level && styles[level] ? styles[level] : "bg-zinc-900 text-zinc-400 border-zinc-700";

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold border ${cls}`}>
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          level === "Critical"
            ? "bg-cyberred-500"
            : level === "High"
            ? "bg-orange-400"
            : level === "Medium"
            ? "bg-amber-400"
            : level === "Low"
            ? "bg-emerald-400"
            : "bg-zinc-500"
        }`}
      />
      {level || "Unassessed"}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: InvestigationStatus | string }> = ({ status }) => {
  const map: Record<string, { label: string; cls: string }> = {
    Pending: { label: "Pending", cls: "bg-zinc-900 text-zinc-300 border-zinc-700" },
    "Under Review": { label: "Under Review", cls: "bg-amber-950/60 text-amber-300 border-amber-700/50" },
    Resolved: { label: "Resolved", cls: "bg-emerald-950/70 text-emerald-300 border-emerald-700/50" },
  };
  const entry = map[status] || { label: status, cls: "bg-zinc-900 text-zinc-400 border-zinc-700" };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${entry.cls}`}>
      {entry.label}
    </span>
  );
};

export const AIStatusBadge: React.FC<{ status: AIStatus | string }> = ({ status }) => {
  const map: Record<string, { label: string; cls: string }> = {
    "Not Started": { label: "AI: Not Started", cls: "bg-zinc-900 text-zinc-400 border-zinc-700" },
    Processing: { label: "AI: Processing", cls: "bg-amber-950/70 text-amber-300 border-amber-700/50" },
    Completed: { label: "AI: Completed", cls: "bg-zinc-800 text-zinc-200 border-zinc-600" },
    Unavailable: { label: "AI: Unavailable", cls: "bg-amber-950/60 text-amber-300 border-amber-700/50" },
    Failed: { label: "AI: Failed", cls: "bg-cyberred-950/80 text-cyberred-400 border-cyberred-700/50" },
  };
  const entry = map[status] || { label: `AI: ${status}`, cls: "bg-zinc-900 text-zinc-400 border-zinc-700" };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono border ${entry.cls}`}>
      {entry.label}
    </span>
  );
};

export const ProvenanceBadge: React.FC<{
  origin:
    | "verified_official_source"
    | "platform_guidance"
    | "ai_generated_recommendation"
    | "unverified_source"
    | "evidence_direct"
    | "ai_inferred"
    | "unverified"
    | string;
}> = ({ origin }) => {
  if (origin === "verified_official_source") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-950/70 text-emerald-300 border border-emerald-800/60">
        Verified Official Source
      </span>
    );
  }
  if (origin === "platform_guidance") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-800 text-zinc-200 border border-zinc-600">
        Platform Guidance
      </span>
    );
  }
  if (origin === "ai_generated_recommendation") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-cyberred-950/70 text-cyberred-300 border border-cyberred-800/60">
        AI-Generated Recommendation
      </span>
    );
  }
  if (origin === "evidence_direct") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-800 text-zinc-200 border border-zinc-600">
        Direct from Evidence
      </span>
    );
  }
  if (origin === "ai_inferred") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-cyberred-950/70 text-cyberred-300 border border-cyberred-800/60">
        AI-Generated Interpretation
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-900 text-zinc-400 border border-zinc-700">
      Unverified Source
    </span>
  );
};
