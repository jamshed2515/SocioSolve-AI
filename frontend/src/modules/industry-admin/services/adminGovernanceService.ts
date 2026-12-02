import api from "../../../services/api";
import type { AdminUserItem, AdminUserListResponse, PartnershipOpportunity } from "../types";

const adminGovernanceService = {
  listAllUsers: async (params: Record<string, unknown> = {}): Promise<AdminUserListResponse> => {
    const { data } = await api.get<AdminUserListResponse>("/admin/users", { params });
    return data;
  },

  setUserApproval: async (userId: string, approve: boolean): Promise<AdminUserItem> => {
    const { data } = await api.put<AdminUserItem>(`/admin/users/${userId}/approval`, { approve });
    return data;
  },

  setUserActive: async (userId: string, active: boolean): Promise<AdminUserItem> => {
    const { data } = await api.put<AdminUserItem>(`/admin/users/${userId}/active`, null, {
      params: { active },
    });
    return data;
  },

  moderatePartnership: async (
    opportunityId: string,
    action: "suspend" | "restore" | "close",
    reason: string | null = null
  ): Promise<PartnershipOpportunity> => {
    const { data } = await api.patch<PartnershipOpportunity>(
      `/admin/partnerships/${opportunityId}/moderate`,
      { action, reason }
    );
    return data;
  },
};

export default adminGovernanceService;
