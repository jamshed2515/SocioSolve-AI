export type OpportunityType =
  | "Mentorship"
  | "Funding"
  | "Seed Funding"
  | "Dataset"
  | "Internship"
  | "Lab Infrastructure"
  | "Pilot Deployment";

export type OpportunityStatus = "Active" | "Allocated" | "Closed" | "Suspended";

export type ApplicationStatus = "Pending" | "Accepted" | "Rejected";

export interface PartnershipOpportunity {
  id: string;
  industryUserId: string;
  industryName: string;
  organizationName: string;
  organizationWebsite?: string | null;
  title: string;
  description: string;
  type: OpportunityType;
  targetCategories: string[];
  resourcesOffered: string[];
  grantAmount: number;
  district?: string | null;
  deadline?: string | null;
  maxTeams: number;
  acceptedTeamsCount: number;
  status: OpportunityStatus;
  moderationNote?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OpportunityListResponse {
  opportunities: PartnershipOpportunity[];
  total: number;
}

export interface CreateOpportunityPayload {
  title: string;
  description: string;
  type: OpportunityType;
  targetCategories: string[];
  resourcesOffered: string[];
  grantAmount?: number;
  district?: string | null;
  deadline?: string | null;
  maxTeams: number;
}

export type UpdateOpportunityPayload = Partial<CreateOpportunityPayload>;

export interface PartnershipApplication {
  id: string;
  partnershipId: string;
  partnershipTitle: string;
  applicantUserId: string;
  applicantName: string;
  applicantEmail: string;
  teamName: string;
  teamId?: string | null;
  proposalId?: string | null;
  message: string;
  status: ApplicationStatus;
  feedback?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationListResponse {
  applications: PartnershipApplication[];
  total: number;
}

export interface ApplyOpportunityPayload {
  teamName: string;
  teamId?: string | null;
  proposalId?: string | null;
  message: string;
}

export type OrganizationType =
  | "HEI"
  | "INDUSTRY"
  | "STARTUP"
  | "MSME"
  | "CSR"
  | "GOV_DEPT"
  | "NGO";

export interface OrganizationProfile {
  id: string;
  ownerUserId?: string | null;
  name: string;
  orgType: OrganizationType;
  district: string;
  address?: string | null;
  website?: string | null;
  description?: string | null;
  domains: string[];
  capabilities: string[];
  contactEmail?: string | null;
  isVerified: boolean;
  isSuspended: boolean;
  activeOffersCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationListResponse {
  organizations: OrganizationProfile[];
  total: number;
}

export interface OrganizationUpsertPayload {
  name: string;
  orgType: OrganizationType;
  district: string;
  address?: string | null;
  website?: string | null;
  description?: string | null;
  domains: string[];
  capabilities: string[];
  contactEmail?: string | null;
}

export type ImpactRecordType =
  | "patent_ip"
  | "startup_incubated"
  | "pilot_deployed"
  | "community_beneficiary";

export interface ImpactRecord {
  id: string;
  title: string;
  recordType: ImpactRecordType;
  district: string;
  category: string;
  beneficiariesCount: number;
  filingCode?: string | null;
  organizationName?: string | null;
  challengeId?: string | null;
  proposalId?: string | null;
  teamId?: string | null;
  notes?: string | null;
  recordedByName?: string | null;
  verified: boolean;
  createdAt: string;
}

export interface ImpactRecordListResponse {
  records: ImpactRecord[];
  total: number;
}

export interface CreateImpactRecordPayload {
  title: string;
  recordType: ImpactRecordType;
  district: string;
  category: string;
  beneficiariesCount: number;
  filingCode?: string | null;
  organizationName?: string | null;
  notes?: string | null;
}

export interface LabelCountItem {
  label: string;
  count: number;
  percentage: number;
  extra?: Record<string, unknown> | null;
}

export interface FunnelStageItem {
  stage: string;
  count: number;
  conversionPct: number;
}

export interface AnalyticsKPIs {
  totalUsers?: number;
  verifiedUsers?: number;
  pendingApprovals?: number;
  totalChallenges?: number;
  publishedChallenges?: number;
  resolvedChallenges?: number;
  resolutionRatePct?: number;
  totalTeams?: number;
  totalProposals?: number;
  acceptedProposals?: number;
  averageProposalScore?: number;
  totalPartnerships?: number;
  activePartnerships?: number;
  totalApplications?: number;
  acceptedPartnershipTeams?: number;
  totalPledgedGrantInr?: number;
  totalOrganizations?: number;
  totalUpvotes?: number;
}

export interface ImpactSummary {
  patentsFiled?: number;
  startupsIncubated?: number;
  pilotsDeployed?: number;
  estimatedBeneficiaries?: number;
  explicitBeneficiaries?: number;
  totalImpactRecords?: number;
  verifiedOrganizations?: number;
}

export interface AnalyticsOverviewResponse {
  filters: Record<string, string | null>;
  kpis: AnalyticsKPIs;
  challengesByCategory: LabelCountItem[];
  challengesByDistrict: LabelCountItem[];
  challengesByStatus: LabelCountItem[];
  proposalsByStatus: LabelCountItem[];
  usersByRole: LabelCountItem[];
  partnershipsByType: LabelCountItem[];
  resolutionFunnel: FunnelStageItem[];
  impactSummary: ImpactSummary;
  generatedAt: string;
}

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  approvalStatus: "approved" | "pending" | "rejected" | string;
  isActive: boolean;
  isVerified: boolean;
  organization?: {
    name?: string | null;
    type?: string | null;
  } | null;
}

export interface AdminUserListResponse {
  users: AdminUserItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AuthUserLite {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  approvalStatus?: string;
}

export function getApiErrorStatus(err: unknown): number | null {
  if (typeof err === "object" && err !== null) {
    const e = err as { response?: { status?: number } };
    return typeof e.response?.status === "number" ? e.response.status : null;
  }
  return null;
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === "object" && err !== null) {
    const e = err as {
      response?: {
        status?: number;
        data?: { detail?: string | Array<{ loc?: unknown[]; msg?: string }> };
      };
      message?: string;
    };
    const status = e.response?.status;
    const detail = e.response?.data?.detail;

    if (Array.isArray(detail) && detail.length > 0) {
      const formatted = detail
        .map((item) => {
          const field = Array.isArray(item.loc)
            ? item.loc.filter((part) => part !== "body").join(".")
            : "";
          return field ? `${field}: ${item.msg || "Invalid value"}` : item.msg || "Validation error";
        })
        .join("; ");
      if (formatted) return formatted;
    }

    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }

    if (status === 401) {
      return "Authentication required or session expired. Please sign in again.";
    }
    if (status === 403) {
      return "Unauthorized: your role or account approval status does not permit this action.";
    }

    return e.message || fallback;
  }
  return fallback;
}
