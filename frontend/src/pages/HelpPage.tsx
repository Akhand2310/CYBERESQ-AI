import React from "react";
import { AlertTriangle, Bot, FileText, HelpCircle, ShieldCheck, UploadCloud } from "lucide-react";

export const HelpPage: React.FC = () => {
  return (
    <div className="max-w-4xl space-y-6">
      <div className="rounded-lg border border-zinc-800 bg-obsidian-900 p-6 space-y-2">
        <div className="flex items-center gap-2 text-cyberred-400 text-xs font-semibold uppercase tracking-wider">
          <HelpCircle className="w-4 h-4" />
          Platform Documentation & Guidance
        </div>
        <h2 className="text-xl font-bold text-white">How to Use CYBERESQ-AI Safely</h2>
        <p className="text-sm text-zinc-400 leading-relaxed">
          CYBERESQ-AI helps ordinary users and investigators organize suspicious digital evidence into structured
          cybersecurity findings, risk levels, and practical next steps.
        </p>
      </div>

      {/* 1. Submitting Evidence */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-6 space-y-3">
        <h3 className="text-base font-semibold text-white flex items-center gap-2">
          <UploadCloud className="w-5 h-5 text-cyberred-500" />
          1. How to Submit Evidence
        </h3>
        <ul className="text-xs text-zinc-300 space-y-2 list-disc pl-5 leading-relaxed">
          <li>
            <strong>Supported inputs:</strong> Text descriptions (English, Hindi, or mixed Hinglish), screenshots/images
            (PNG, JPG, WEBP), PDF documents, TXT files, EML email exports, and audio recordings (MP3, WAV, OGG, M4A, AAC, FLAC).
          </li>
          <li>
            <strong>What NOT to submit:</strong> Never share passwords, banking PINs, OTPs, CVV codes, or full payment card numbers.
            Redact sensitive personal details when possible.
          </li>
          <li>
            <strong>Upload limits:</strong> Up to 10 files per investigation, max 15 MB per file and 50 MB total.
          </li>
        </ul>
      </section>

      {/* 2. How AI Analysis Works */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-6 space-y-3">
        <h3 className="text-base font-semibold text-white flex items-center gap-2">
          <Bot className="w-5 h-5 text-cyberred-500" />
          2. How Gemini AI Analysis Works
        </h3>
        <p className="text-xs text-zinc-300 leading-relaxed">
          The backend extracts text from PDF, TXT, and EML files (without opening links or executing attachments) and
          sends your description alongside supported images or audio to the official Google Gemini API on the backend.
          Gemini returns a strict structured assessment covering incident classification, risk score, suspicious
          patterns, evidence-backed observations, and safety actions in your chosen language (English or Hindi).
        </p>
        <p className="text-xs text-zinc-400 leading-relaxed">
          If <code className="font-mono text-zinc-200">GEMINI_API_KEY</code> is not configured in{" "}
          <code className="font-mono text-zinc-200">backend/.env</code>, CYBERESQ-AI transparently marks the AI status
          as unavailable while still saving your evidence and extracting URLs, emails, and phone numbers deterministically.
        </p>
      </section>

      {/* 3. Risk Levels */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-6 space-y-3">
        <h3 className="text-base font-semibold text-white flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-cyberred-500" />
          3. What Risk Levels Mean
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded border border-cyberred-800/60 bg-cyberred-950/30 p-3">
            <div className="font-semibold text-cyberred-300">Critical (80–100)</div>
            <p className="text-zinc-300 mt-1">
              Strong indicators of active credential theft, financial fraud, or account compromise requiring immediate action.
            </p>
          </div>
          <div className="rounded border border-orange-700/50 bg-orange-950/20 p-3">
            <div className="font-semibold text-orange-300">High (60–79)</div>
            <p className="text-zinc-300 mt-1">
              Clear social-engineering lures, impersonation patterns, or suspicious links likely intended to deceive.
            </p>
          </div>
          <div className="rounded border border-amber-700/40 bg-amber-950/20 p-3">
            <div className="font-semibold text-amber-300">Medium (35–59)</div>
            <p className="text-zinc-300 mt-1">
              Ambiguous or partially suspicious indicators; verify independently through official channels before acting.
            </p>
          </div>
          <div className="rounded border border-emerald-700/40 bg-emerald-950/20 p-3">
            <div className="font-semibold text-emerald-300">Low (0–34)</div>
            <p className="text-zinc-300 mt-1">
              Minimal risk signals observed in the submitted sample, though absence of evidence does not prove safety.
            </p>
          </div>
        </div>
      </section>

      {/* 4. What Can & Cannot Be Verified */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-6 space-y-3">
        <h3 className="text-base font-semibold text-white flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-cyberred-500" />
          4. What CYBERESQ-AI Can and Cannot Verify
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded border border-zinc-800 bg-obsidian-950/60 p-4 space-y-1.5">
            <div className="font-semibold text-emerald-300">What It CAN Do</div>
            <ul className="list-disc pl-4 text-zinc-300 space-y-1">
              <li>Extract URLs, email headers, phone numbers, and text safely without executing files.</li>
              <li>Analyze screenshots, messages, documents, and audio for known scam tactics.</li>
              <li>Organize immediate containment, account-hardening, and verified reporting steps.</li>
            </ul>
          </div>
          <div className="rounded border border-zinc-800 bg-obsidian-950/60 p-4 space-y-1.5">
            <div className="font-semibold text-amber-300">What It CANNOT Verify</div>
            <ul className="list-disc pl-4 text-zinc-300 space-y-1">
              <li>It does NOT visit suspicious websites or detonate attachments in a live sandbox.</li>
              <li>It does NOT query live external threat-intel feeds or telecom/bank databases.</li>
              <li>It will NEVER certify a link or sender as safe simply because it looks legitimate.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 5. Interpreting Reports */}
      <section className="rounded-lg border border-zinc-800 bg-obsidian-900 p-6 space-y-2">
        <h3 className="text-base font-semibold text-white flex items-center gap-2">
          <FileText className="w-5 h-5 text-cyberred-500" />
          5. How to Interpret Investigation Reports
        </h3>
        <p className="text-xs text-zinc-300 leading-relaxed">
          Every finding and recommendation carries an explicit provenance label:{" "}
          <strong>Verified Official Source</strong> applies only to vetted external government or regulatory reporting
          portals; <strong>Platform Guidance</strong> indicates general safety recommendations written by CYBERESQ-AI;{" "}
          <strong>AI-Generated Recommendation</strong> indicates actions produced by Gemini; and{" "}
          <strong>Unverified Source</strong> indicates observables or references that have not been independently
          verified.
        </p>
      </section>
    </div>
  );
};
