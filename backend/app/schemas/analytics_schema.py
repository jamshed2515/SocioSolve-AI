"""
Pydantic schemas for Module 6: District & Sector Analytics + Innovation/IP Impact Tracking (FR-6.4, FR-6.5, FR-6.6).
"""
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime
from app.models.impact import ImpactRecordType


class CreateImpactRecordRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    recordType: ImpactRecordType = Field(default=ImpactRecordType.PILOT_DEPLOYED)
    district: str = Field(default="Ranchi", min_length=2, max_length=100)
    category: str = Field(default="Environment & Water", max_length=100)
    beneficiariesCount: int = Field(default=0, ge=0, le=10000000)
    filingCode: Optional[str] = Field(default=None, max_length=100)
    organizationName: Optional[str] = Field(default=None, max_length=200)
    challengeId: Optional[str] = None
    proposalId: Optional[str] = None
    teamId: Optional[str] = None
    notes: Optional[str] = Field(default=None, max_length=1500)


class ImpactRecordResponse(BaseModel):
    id: str
    title: str
    recordType: ImpactRecordType
    district: str
    category: str
    beneficiariesCount: int = 0
    filingCode: Optional[str] = None
    organizationName: Optional[str] = None
    challengeId: Optional[str] = None
    proposalId: Optional[str] = None
    teamId: Optional[str] = None
    notes: Optional[str] = None
    recordedByName: Optional[str] = None
    verified: bool = True
    createdAt: datetime


class ImpactRecordListResponse(BaseModel):
    records: List[ImpactRecordResponse]
    total: int


class LabelCountItem(BaseModel):
    label: str
    count: int
    percentage: float = 0.0
    extra: Optional[Dict[str, Any]] = None


class FunnelStageItem(BaseModel):
    stage: str
    count: int
    conversionPct: float = 0.0


class AnalyticsOverviewResponse(BaseModel):
    filters: Dict[str, Optional[str]]
    kpis: Dict[str, Any]
    challengesByCategory: List[LabelCountItem]
    challengesByDistrict: List[LabelCountItem]
    challengesByStatus: List[LabelCountItem]
    proposalsByStatus: List[LabelCountItem]
    usersByRole: List[LabelCountItem]
    partnershipsByType: List[LabelCountItem]
    resolutionFunnel: List[FunnelStageItem]
    impactSummary: Dict[str, Any]
    generatedAt: datetime
