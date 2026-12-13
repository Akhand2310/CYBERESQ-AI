import {
  ActionCenterResponse,
  ActionRecommendation,
  DashboardStats,
  HealthData,
  InvestigationDetail,
  InvestigationListResponse,
  SettingsData,
  SharedReportData,
  ShareToggleResponse,
  ThreatIntelResponse,
} from "../types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") || "/api";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        detail = typeof errBody.detail === "string" ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // ignore parse failure
    }
    throw new ApiError(detail, res.status);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getHealth: () => request<HealthData>("/health"),

  getDashboard: () => request<DashboardStats>("/dashboard"),

  listInvestigations: (params?: {
    q?: string;
    risk_level?: string;
    category?: string;
    status?: string;
    ai_status?: string;
    sort?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set("q", params.q);
    if (params?.risk_level && params.risk_level !== "all") sp.set("risk_level", params.risk_level);
    if (params?.category && params.category !== "all") sp.set("category", params.category);
    if (params?.status && params.status !== "all") sp.set("status", params.status);
    if (params?.ai_status && params.ai_status !== "all") sp.set("ai_status", params.ai_status);
    if (params?.sort) sp.set("sort", params.sort);
    const qs = sp.toString();
    return request<InvestigationListResponse>(`/investigations${qs ? `?${qs}` : ""}`);
  },

  getInvestigation: (id: string) => request<InvestigationDetail>(`/investigations/${id}`),

  createInvestigationWithProgress: (
    formData: FormData,
    onProgress?: (pct: number) => void
  ): Promise<InvestigationDetail> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_BASE}/investigations`);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText) as InvestigationDetail);
          } catch {
            reject(new ApiError("Invalid server response format.", xhr.status));
          }
        } else {
          let detail = `Upload failed (${xhr.status})`;
          try {
            const parsed = JSON.parse(xhr.responseText);
            if (parsed?.detail) detail = String(parsed.detail);
          } catch {
            // ignore
          }
          reject(new ApiError(detail, xhr.status));
        }
      };

      xhr.onerror = () => {
        reject(new ApiError("Network error while communicating with CYBERESQ-AI backend.", 0));
      };

      xhr.send(formData);
    });
  },

  reanalyzeInvestigation: (id: string, preferredLanguage?: string) => {
    const qs = preferredLanguage ? `?preferred_language=${encodeURIComponent(preferredLanguage)}` : "";
    return request<InvestigationDetail>(`/investigations/${id}/analyze${qs}`, {
      method: "POST",
    });
  },

  updateInvestigation: (id: string, data: { status?: string; title?: string }) =>
    request<InvestigationDetail>(`/investigations/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  deleteInvestigation: (id: string) =>
    request<{ deleted: boolean; id: string; case_number: string }>(`/investigations/${id}`, {
      method: "DELETE",
    }),

  getThreatIntel: (params?: { indicator_type?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.indicator_type && params.indicator_type !== "all") {
      sp.set("indicator_type", params.indicator_type);
    }
    if (params?.q) sp.set("q", params.q);
    const qs = sp.toString();
    return request<ThreatIntelResponse>(`/threat-intel${qs ? `?${qs}` : ""}`);
  },

  getActionCenter: () => request<ActionCenterResponse>("/actions"),

  updateActionStatus: (actionId: string, status: "pending" | "completed" | "dismissed") =>
    request<ActionRecommendation>(`/actions/${actionId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  toggleReportShare: (id: string, enable: boolean) =>
    request<ShareToggleResponse>(`/reports/${id}/share?enable=${enable}`, {
      method: "POST",
    }),

  getSharedReport: (token: string) => request<SharedReportData>(`/reports/shared/${token}`),

  downloadPdfReport: async (id: string, caseNumber: string) => {
    const res = await fetch(`${API_BASE}/reports/${id}/pdf`);
    if (!res.ok) {
      throw new ApiError("Failed to generate PDF report.", res.status);
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CYBERESQ-Report-${caseNumber}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  getSettings: () => request<SettingsData>("/settings"),

  updateSettings: (data: { preferred_language?: string; region?: string }) =>
    request<SettingsData>("/settings", {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  purgeAllData: () =>
    request<{ deleted_investigations: number; status: string }>("/settings/data", {
      method: "DELETE",
    }),
};
