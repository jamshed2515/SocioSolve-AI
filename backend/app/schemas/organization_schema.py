"""
Pydantic schemas for Module 6: Organization Directory & Profiles (FR-6.1).
"""
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
from app.models.organization import OrganizationType


class OrganizationUpsertRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    orgType: OrganizationType = Field(default=OrganizationType.INDUSTRY)
    district: str = Field(default="Ranchi", min_length=2, max_length=100)
    address: Optional[str] = Field(default=None, max_length=300)
    website: Optional[str] = Field(default=None, max_length=300)
    description: Optional[str] = Field(default=None, max_length=2000)
    domains: List[str] = Field(default_factory=list, max_length=20)
    capabilities: List[str] = Field(default_factory=list, max_length=20)
    contactEmail: Optional[str] = Field(default=None, max_length=150)


class OrganizationUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    orgType: Optional[OrganizationType] = None
    district: Optional[str] = Field(default=None, min_length=2, max_length=100)
    address: Optional[str] = Field(default=None, max_length=300)
    website: Optional[str] = Field(default=None, max_length=300)
    description: Optional[str] = Field(default=None, max_length=2000)
    domains: Optional[List[str]] = Field(default=None, max_length=20)
    capabilities: Optional[List[str]] = Field(default=None, max_length=20)
    contactEmail: Optional[str] = Field(default=None, max_length=150)


class OrganizationVerifyRequest(BaseModel):
    isVerified: bool
    isSuspended: Optional[bool] = None


class OrganizationResponse(BaseModel):
    id: str
    ownerUserId: Optional[str] = None
    name: str
    orgType: OrganizationType
    district: str
    address: Optional[str] = None
    website: Optional[str] = None
    description: Optional[str] = None
    domains: List[str] = []
    capabilities: List[str] = []
    contactEmail: Optional[str] = None
    isVerified: bool = False
    isSuspended: bool = False
    activeOffersCount: int = 0
    createdAt: datetime
    updatedAt: datetime


class OrganizationListResponse(BaseModel):
    organizations: List[OrganizationResponse]
    total: int
