"""
Pydantic schemas for Module 6: Industry Partnerships & Resource Offers.
"""
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
from app.models.partnership import OpportunityType, OpportunityStatus, ApplicationStatus


class CreateOpportunityRequest(BaseModel):
    title: str = Field(..., min_length=5, max_length=150, description="Title of the partnership opportunity")
    description: str = Field(..., min_length=20, max_length=3000, description="Detailed description of the opportunity")
    type: OpportunityType = Field(default=OpportunityType.MENTORSHIP, description="Opportunity type")
    targetCategories: List[str] = Field(..., min_length=1, description="Target challenge categories")
    resourcesOffered: List[str] = Field(..., min_length=1, description="Resources offered by the industry partner")
    grantAmount: float = Field(default=0.0, ge=0.0, le=100000000.0, description="Optional grant/funding amount in INR")
    district: Optional[str] = Field(default=None, max_length=100, description="Target district/region")
    deadline: Optional[str] = Field(default=None, max_length=50, description="Optional application deadline")
    maxTeams: int = Field(default=3, ge=1, le=50, description="Maximum number of teams that can be accepted")


class UpdateOpportunityRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=5, max_length=150)
    description: Optional[str] = Field(default=None, min_length=20, max_length=3000)
    type: Optional[OpportunityType] = None
    targetCategories: Optional[List[str]] = Field(default=None, min_length=1)
    resourcesOffered: Optional[List[str]] = Field(default=None, min_length=1)
    grantAmount: Optional[float] = Field(default=None, ge=0.0, le=100000000.0)
    district: Optional[str] = Field(default=None, max_length=100)
    deadline: Optional[str] = Field(default=None, max_length=50)
    maxTeams: Optional[int] = Field(default=None, ge=1, le=50)


class OpportunityStatusUpdateRequest(BaseModel):
    status: OpportunityStatus = Field(..., description="Active, Allocated, or Closed")


class OpportunityResponse(BaseModel):
    id: str
    industryUserId: str
    industryName: str
    organizationName: str
    organizationWebsite: Optional[str] = None
    title: str
    description: str
    type: OpportunityType
    targetCategories: List[str]
    resourcesOffered: List[str]
    grantAmount: float = 0.0
    district: Optional[str] = None
    deadline: Optional[str] = None
    maxTeams: int
    acceptedTeamsCount: int
    status: OpportunityStatus
    moderationNote: Optional[str] = None
    createdAt: datetime
    updatedAt: datetime


class OpportunityListResponse(BaseModel):
    opportunities: List[OpportunityResponse]
    total: int


class ApplyOpportunityRequest(BaseModel):
    teamName: str = Field(..., min_length=2, max_length=100, description="Name of the student team applying")
    teamId: Optional[str] = Field(default=None, description="Optional Module 3 team ObjectId")
    proposalId: Optional[str] = Field(default=None, description="Optional Module 4 proposal ObjectId")
    message: str = Field(..., min_length=20, max_length=2000, description="Application pitch message explaining why the team fits")


class UpdateApplicationStatusRequest(BaseModel):
    status: ApplicationStatus = Field(..., description="Accepted or Rejected")
    feedback: Optional[str] = Field(default=None, max_length=1000, description="Optional review feedback from partner")


class ApplicationResponse(BaseModel):
    id: str
    partnershipId: str
    partnershipTitle: str
    applicantUserId: str
    applicantName: str
    applicantEmail: str
    teamName: str
    teamId: Optional[str] = None
    proposalId: Optional[str] = None
    message: str
    status: ApplicationStatus
    feedback: Optional[str] = None
    createdAt: datetime
    updatedAt: datetime


class ApplicationListResponse(BaseModel):
    applications: List[ApplicationResponse]
    total: int
