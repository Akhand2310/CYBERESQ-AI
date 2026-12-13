import React from "react";
import { AlertTriangle, Loader2, ShieldAlert } from "lucide-react";

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="border border-zinc-800 bg-obsidian-900 rounded-lg p-8 sm:p-12 text-center flex flex-col items-center justify-center">
    <div className="w-12 h-12 rounded-lg bg-obsidian-800 border border-zinc-700 flex items-center justify-center text-zinc-400 mb-4">
      {icon || <ShieldAlert className="w-6 h-6 text-cyberred-500" />}
    </div>
    <h3 className="text-base font-semibold text-zinc-100 mb-1.5">{title}</h3>
    <p className="text-sm text-zinc-400 max-w-md mb-5 leading-relaxed">{description}</p>
    {action}
  </div>
);

export const ErrorBanner: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div className="border border-cyberred-800/70 bg-cyberred-950/40 rounded-lg p-4 flex items-start justify-between gap-4">
    <div className="flex items-start gap-3">
      <AlertTriangle className="w-5 h-5 text-cyberred-400 shrink-0 mt-0.5" />
      <div>
        <p className="text-sm font-medium text-cyberred-300">Operation Error</p>
        <p className="text-xs text-zinc-300 mt-0.5 leading-relaxed">{message}</p>
      </div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="px-3 py-1.5 text-xs font-medium rounded bg-obsidian-800 hover:bg-obsidian-700 text-zinc-200 border border-zinc-700 shrink-0"
      >
        Retry
      </button>
    )}
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = "Loading workspace data..." }) => (
  <div className="border border-zinc-800 bg-obsidian-900 rounded-lg p-10 flex flex-col items-center justify-center gap-3">
    <Loader2 className="w-6 h-6 text-cyberred-500 animate-spin" />
    <p className="text-sm text-zinc-400">{label}</p>
  </div>
);
