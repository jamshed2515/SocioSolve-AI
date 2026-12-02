import api from "./api";

const organizationService = {
  listOrganizations: async (params = {}) => {
    const { data } = await api.get("/organizations", { params });
    return data;
  },

  getMyOrganization: async () => {
    const { data } = await api.get("/organizations/me");
    return data;
  },

  upsertMyOrganization: async (payload) => {
    const { data } = await api.put("/organizations/me", payload);
    return data;
  },

  createOrganizationAdmin: async (payload) => {
    const { data } = await api.post("/organizations", payload);
    return data;
  },

  verifyOrganization: async (orgId, { isVerified, isSuspended }) => {
    const { data } = await api.patch(`/organizations/${orgId}/verify`, {
      isVerified,
      isSuspended,
    });
    return data;
  },
};

export default organizationService;
