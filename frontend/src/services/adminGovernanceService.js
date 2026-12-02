import api from "./api";

const adminGovernanceService = {
  listAllUsers: async (params = {}) => {
    const { data } = await api.get("/admin/users", { params });
    return data;
  },

  setUserApproval: async (userId, approve) => {
    const { data } = await api.put(`/admin/users/${userId}/approval`, { approve });
    return data;
  },

  setUserActive: async (userId, active) => {
    const { data } = await api.put(`/admin/users/${userId}/active`, null, {
      params: { active },
    });
    return data;
  },

  moderatePartnership: async (opportunityId, action, reason = null) => {
    const { data } = await api.patch(`/admin/partnerships/${opportunityId}/moderate`, {
      action,
      reason,
    });
    return data;
  },
};

export default adminGovernanceService;
