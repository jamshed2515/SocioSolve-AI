import api from "./api";

const analyticsService = {
  getOverview: async (params = {}) => {
    const { data } = await api.get("/analytics/overview", { params });
    return data;
  },

  exportCsv: async (params = {}) => {
    const response = await api.get("/analytics/export", {
      params,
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
  },

  listImpactRecords: async (params = {}) => {
    const { data } = await api.get("/analytics/impact-records", { params });
    return data;
  },

  createImpactRecord: async (payload) => {
    const { data } = await api.post("/analytics/impact-records", payload);
    return data;
  },
};

export default analyticsService;
