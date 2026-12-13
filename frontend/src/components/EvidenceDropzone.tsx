import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FileAudio,
  FileImage,
  FileText,
  Mail,
  Trash2,
  UploadCloud,
  X,
  AlertCircle,
} from "lucide-react";

export interface SelectedEvidenceFile {
  id: string;
  file: File;
  previewUrl?: string;
}

const ALLOWED_EXTS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".pdf",
  ".txt",
  ".eml",
  ".mp3",
  ".wav",
  ".ogg",
  ".m4a",
  ".aac",
  ".flac",
];

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_TOTAL_BYTES = 50 * 1024 * 1024;
const MAX_FILES = 10;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getExt(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

interface EvidenceDropzoneProps {
  files: SelectedEvidenceFile[];
  onChange: (next: SelectedEvidenceFile[]) => void;
  disabled?: boolean;
}

export const EvidenceDropzone: React.FC<EvidenceDropzoneProps> = ({
  files,
  onChange,
  disabled = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const totalBytes = useMemo(
    () => files.reduce((acc, item) => acc + item.file.size, 0),
    [files]
  );

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      files.forEach((f) => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      });
    };
  }, []);

  const addFiles = (incoming: FileList | File[]) => {
    setValidationError(null);
    const list = Array.from(incoming);
    if (!list.length) return;

    const next = [...files];
    let runningBytes = totalBytes;
    const errors: string[] = [];

    for (const f of list) {
      if (next.length >= MAX_FILES) {
        errors.push(`Maximum ${MAX_FILES} files allowed per investigation.`);
        break;
      }
      const ext = getExt(f.name);
      if (!ALLOWED_EXTS.includes(ext)) {
        errors.push(`'${f.name}' rejected: unsupported type '${ext || "unknown"}'.`);
        continue;
      }
      if (f.size === 0) {
        errors.push(`'${f.name}' rejected: file is empty (0 bytes).`);
        continue;
      }
      if (f.size > MAX_FILE_BYTES) {
        errors.push(`'${f.name}' rejected: exceeds 15 MB per-file limit.`);
        continue;
      }
      if (runningBytes + f.size > MAX_TOTAL_BYTES) {
        errors.push(`'${f.name}' rejected: exceeds 50 MB total upload limit.`);
        continue;
      }

      runningBytes += f.size;
      const isImg = [".png", ".jpg", ".jpeg", ".webp"].includes(ext);
      next.push({
        id: `${f.name}-${f.size}-${Math.random().toString(36).slice(2, 8)}`,
        file: f,
        previewUrl: isImg ? URL.createObjectURL(f) : undefined,
      });
    }

    if (errors.length) {
      setValidationError(errors.join(" "));
    }
    onChange(next);
  };

  const removeFile = (id: string) => {
    const target = files.find((f) => f.id === id);
    if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
    onChange(files.filter((f) => f.id !== id));
    setValidationError(null);
  };

  const clearAll = () => {
    files.forEach((f) => {
      if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    });
    onChange([]);
    setValidationError(null);
  };

  const renderIcon = (name: string) => {
    const ext = getExt(name);
    if ([".png", ".jpg", ".jpeg", ".webp"].includes(ext)) {
      return <FileImage className="w-5 h-5 text-zinc-300" />;
    }
    if ([".mp3", ".wav", ".ogg", ".m4a", ".aac", ".flac"].includes(ext)) {
      return <FileAudio className="w-5 h-5 text-amber-400" />;
    }
    if (ext === ".eml") {
      return <Mail className="w-5 h-5 text-cyberred-400" />;
    }
    return <FileText className="w-5 h-5 text-zinc-300" />;
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (!disabled && e.dataTransfer.files) addFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
          dragOver
            ? "border-cyberred-500 bg-cyberred-950/20"
            : "border-zinc-700 bg-obsidian-950/60 hover:border-zinc-600"
        } ${disabled ? "opacity-60 pointer-events-none" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ALLOWED_EXTS.join(",")}
          className="hidden"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <UploadCloud className="w-8 h-8 text-cyberred-500 mx-auto mb-2.5" />
        <p className="text-sm font-medium text-zinc-200">
          Drag and drop suspicious files here, or{" "}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-cyberred-400 hover:text-cyberred-300 underline underline-offset-2 font-semibold"
          >
            browse files
          </button>
        </p>
        <p className="text-xs text-zinc-400 mt-1.5">
          Supported: Screenshots/Images (PNG, JPG, WEBP), PDF, TXT, EML emails, Audio (MP3, WAV, OGG, M4A, AAC, FLAC)
        </p>
        <p className="text-[11px] text-zinc-500 mt-1 font-mono">
          Limits: Max {MAX_FILES} files · 15 MB per file · 50 MB total per investigation
        </p>
      </div>

      {validationError && (
        <div className="flex items-start gap-2 rounded border border-cyberred-800/70 bg-cyberred-950/40 px-3.5 py-2.5 text-xs text-cyberred-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{validationError}</span>
        </div>
      )}

      {files.length > 0 && (
        <div className="border border-zinc-800 rounded-lg bg-obsidian-950/70 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-zinc-400 pb-2 border-b border-zinc-800">
            <span>
              {files.length} file(s) staged · {formatBytes(totalBytes)} / 50 MB
            </span>
            <button
              type="button"
              onClick={clearAll}
              disabled={disabled}
              className="inline-flex items-center gap-1 text-zinc-400 hover:text-cyberred-400 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear all
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {files.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 p-2.5 rounded border border-zinc-800 bg-obsidian-900"
              >
                {item.previewUrl ? (
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="w-11 h-11 rounded object-cover border border-zinc-700 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded bg-obsidian-800 border border-zinc-700 flex items-center justify-center shrink-0">
                    {renderIcon(item.file.name)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-zinc-200 truncate" title={item.file.name}>
                    {item.file.name}
                  </p>
                  <p className="text-[11px] text-zinc-500 font-mono">
                    {formatBytes(item.file.size)} · {getExt(item.file.name).replace(".", "").toUpperCase()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeFile(item.id)}
                  disabled={disabled}
                  className="p-1 text-zinc-500 hover:text-cyberred-400 rounded"
                  aria-label={`Remove ${item.file.name}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
