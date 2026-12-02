"""
Pydantic schemas for Module 6: Administrative Governance & Moderation (FR-6.3).
"""
from pydantic import BaseModel, Field
from typing import List, Optional
from app.schemas.profile_schema import UserProfileResponse


class AdminUserListResponse(BaseModel):
    users: List[UserProfileResponse]
    total: int
    page: int
    limit: int
    totalPages: int


class ModeratePartnershipRequest(BaseModel):
    action: str = Field(..., pattern="^(suspend|restore|close)$")
    reason: Optional[str] = Field(default=None, max_length=500)
