import api from "../../../services/api";
import type {
  ApplicationListResponse,
  ApplicationStatus,
  ApplyOpportunityPayload,
  CreateOpportunityPayload,
  OpportunityListResponse,
  OpportunityStatus,
  PartnershipApplication,
  PartnershipOpportunity,
  UpdateOpportunityPayload,
} from "../types";

const partnershipService = {
  getOpportunities: (params: Record<string, unknown> = {}) =>
    api.get<OpportunityListResponse>("/partnerships", { params }),

  getOpportunityById: (id: string) =>
    api.get<PartnershipOpportunity>(`/partnerships/${id}`),

  getMyOpportunities: () =>
    api.get<OpportunityListResponse>("/partnerships/my/opportunities"),

  getMyIncomingApplications: () =>
    api.get<ApplicationListResponse>("/partnerships/my/incoming-applications"),

  createOpportunity: (data: CreateOpportunityPayload) =>
    api.post<PartnershipOpportunity>("/partnerships", data),

  updateOpportunity: (id: string, data: UpdateOpportunityPayload) =>
    api.put<PartnershipOpportunity>(`/partnerships/${id}`, data),

  updateOpportunityStatus: (id: string, status: OpportunityStatus) =>
    api.patch<PartnershipOpportunity>(`/partnerships/${id}/status`, { status }),

  applyToOpportunity: (id: string, data: ApplyOpportunityPayload) =>
    api.post<PartnershipApplication>(`/partnerships/${id}/apply`, data),

  getMyApplications: () =>
    api.get<ApplicationListResponse>("/partnerships/my/applications"),

  getOpportunityApplications: (id: string) =>
    api.get<ApplicationListResponse>(`/partnerships/${id}/applications`),

  updateApplicationStatus: (
    applicationId: string,
    status: ApplicationStatus,
    feedback: string | null = null
  ) =>
    api.patch<PartnershipApplication>(`/partnerships/applications/${applicationId}/status`, {
      status,
      feedback,
    }),
};

export default partnershipService;
