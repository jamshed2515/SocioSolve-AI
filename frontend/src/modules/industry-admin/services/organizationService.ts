import api from "../../../services/api";
import type {
  OrganizationListResponse,
  OrganizationProfile,
  OrganizationUpsertPayload,
} from "../types";

const organizationService = {
  listOrganizations: async (params: Record<string, unknown> = {}): Promise<OrganizationListResponse> => {
    const { data } = await api.get<OrganizationListResponse>("/organizations", { params });
    return data;
  },

  getMyOrganization: async (): Promise<OrganizationProfile | null> => {
    const { data } = await api.get<OrganizationProfile | null>("/organizations/me");
    return data;
  },

  upsertMyOrganization: async (payload: OrganizationUpsertPayload): Promise<OrganizationProfile> => {
    const { data } = await api.put<OrganizationProfile>("/organizations/me", payload);
    return data;
  },

  getOrganizationById: async (orgId: string): Promise<OrganizationProfile> => {
    const { data } = await api.get<OrganizationProfile>(`/organizations/${orgId}`);
    return data;
  },

  updateOrganization: async (
    orgId: string,
    payload: Partial<OrganizationUpsertPayload>
  ): Promise<OrganizationProfile> => {
    const { data } = await api.put<OrganizationProfile>(`/organizations/${orgId}`, payload);
    return data;
  },

  createOrganizationAdmin: async (payload: OrganizationUpsertPayload): Promise<OrganizationProfile> => {
    const { data } = await api.post<OrganizationProfile>("/organizations", payload);
    return data;
  },

  verifyOrganization: async (
    orgId: string,
    body: { isVerified: boolean; isSuspended?: boolean }
  ): Promise<OrganizationProfile> => {
    const { data } = await api.patch<OrganizationProfile>(`/organizations/${orgId}/verify`, body);
    return data;
  },
};

export default organizationService;
