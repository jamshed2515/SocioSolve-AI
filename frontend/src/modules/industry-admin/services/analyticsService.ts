import api from "../../../services/api";
import type {
  AnalyticsOverviewResponse,
  CreateImpactRecordPayload,
  ImpactRecord,
  ImpactRecordListResponse,
} from "../types";

async function rethrowReadableBlobError(err: unknown): Promise<never> {
  if (typeof err === "object" && err !== null) {
    const e = err as { response?: { status?: number; data?: unknown }; message?: string };
    if (e.response?.data instanceof Blob) {
      try {
        const text = await e.response.data.text();
        const parsed = JSON.parse(text) as { detail?: string };
        if (parsed?.detail) {
          throw new Error(parsed.detail);
        }
      } catch (inner) {
        if (inner instanceof Error && inner.message && !(inner instanceof SyntaxError)) {
          throw inner;
        }
      }
      if (e.response.status === 401) {
        throw new Error("Authentication required or session expired. Please sign in again.");
      }
      if (e.response.status === 403) {
        throw new Error("Unauthorized: you do not have permission to export analytics reports.");
      }
    }
  }
  throw err;
}

const analyticsService = {
  getOverview: async (params: Record<string, string | undefined> = {}): Promise<AnalyticsOverviewResponse> => {
    const { data } = await api.get<AnalyticsOverviewResponse>("/analytics/overview", { params });
    return data;
  },

  exportCsv: async (params: Record<string, string | undefined> = {}): Promise<void> => {
    try {
      const response = await api.get<BlobPart>("/analytics/export", {
        params: { ...params, format: "csv" },
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: "text/csv" }));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "sociosolve-analytics-report.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      await rethrowReadableBlobError(err);
    }
  },

  exportPdf: async (params: Record<string, string | undefined> = {}): Promise<void> => {
    try {
      const response = await api.get<BlobPart>("/analytics/export/pdf", {
        params,
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "sociosolve-analytics-report.pdf");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      await rethrowReadableBlobError(err);
    }
  },

  listImpactRecords: async (params: Record<string, string | undefined> = {}): Promise<ImpactRecordListResponse> => {
    const { data } = await api.get<ImpactRecordListResponse>("/analytics/impact-records", { params });
    return data;
  },

  createImpactRecord: async (payload: CreateImpactRecordPayload): Promise<ImpactRecord> => {
    const { data } = await api.post<ImpactRecord>("/analytics/impact-records", payload);
    return data;
  },

  verifyImpactRecord: async (recordId: string, verified: boolean): Promise<ImpactRecord> => {
    const { data } = await api.patch<ImpactRecord>(`/analytics/impact-records/${recordId}/verify`, null, {
      params: { verified },
    });
    return data;
  },
};

export default analyticsService;
