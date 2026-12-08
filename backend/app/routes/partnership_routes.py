"""
API routes for Module 6: Industry Partnerships & Resource Offers.
All static routes are defined before parameterized routes to ensure clean path matching.
"""
from fastapi import APIRouter, Depends, Query, status
from typing import Optional

from app.middleware.auth_middleware import get_current_user, require_role
from app.models.user import UserRole
from app.schemas.partnership_schema import (
    CreateOpportunityRequest,
    UpdateOpportunityRequest,
    OpportunityStatusUpdateRequest,
    OpportunityResponse,
    OpportunityListResponse,
    ApplyOpportunityRequest,
    ApplicationResponse,
    ApplicationListResponse,
    UpdateApplicationStatusRequest,
)
from app.services import partnership_service

router = APIRouter()


# ── Industry Partner Operations ────────────────────────────────────────────────

@router.post(
    "",
    response_model=OpportunityResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new partnership opportunity (Industry Partner)",
)
async def create_opportunity(
    payload: CreateOpportunityRequest,
    current_user: dict = Depends(require_role(UserRole.INDUSTRY)),
):
    """Approved Industry partner creates a Mentorship, Funding, Dataset, Lab, Pilot, or Internship offer."""
    return await partnership_service.create_opportunity(user=current_user, payload=payload)


@router.get(
    "/my/opportunities",
    response_model=OpportunityListResponse,
    summary="Get my created opportunities (Industry Partner)",
)
async def get_my_opportunities(
    current_user: dict = Depends(require_role(UserRole.INDUSTRY)),
):
    """Industry partner retrieves all opportunities they created."""
    return await partnership_service.get_my_opportunities(industry_user_id=str(current_user["_id"]))


@router.get(
    "/my/incoming-applications",
    response_model=ApplicationListResponse,
    summary="Get all incoming applications across all my opportunities (Industry Partner)",
)
async def get_my_incoming_applications(
    current_user: dict = Depends(require_role(UserRole.INDUSTRY)),
):
    """Industry partner views all submitted applications across all their opportunities."""
    return await partnership_service.get_all_incoming_applications(industry_user_id=str(current_user["_id"]))


# ── Student Application Operations ─────────────────────────────────────────────

@router.get(
    "/my/applications",
    response_model=ApplicationListResponse,
    summary="Get my submitted applications (Student)",
)
async def get_my_applications(
    current_user: dict = Depends(require_role(UserRole.STUDENT)),
):
    """Student views all applications their team has submitted and their live statuses."""
    return await partnership_service.get_my_applications(student_user_id=str(current_user["_id"]))


# ── General Opportunity Browsing ───────────────────────────────────────────────

@router.get(
    "",
    response_model=OpportunityListResponse,
    summary="Browse partnership opportunities",
)
async def list_opportunities(
    type: Optional[str] = Query(None, description="Filter by offer type"),
    category: Optional[str] = Query(None, description="Filter by challenge category"),
    status: Optional[str] = Query(None, description="Filter by status (Active, Allocated, Closed)"),
    district: Optional[str] = Query(None, description="Filter by district"),
    search: Optional[str] = Query(None, description="Search keyword in title, description, or organization"),
    includeSuspended: bool = Query(False, description="Admin only: include suspended offers"),
    current_user: dict = Depends(get_current_user),
):
    """Browse partnership opportunities with filtering. Hides suspended partners automatically."""
    allow_suspended = includeSuspended and current_user.get("role") == UserRole.ADMIN.value
    return await partnership_service.get_opportunities(
        opportunity_type=type,
        category=category,
        status_filter=status,
        district=district,
        search=search,
        include_suspended=allow_suspended,
    )


@router.get(
    "/{opportunity_id}",
    response_model=OpportunityResponse,
    summary="Get opportunity details by ID",
)
async def get_opportunity(
    opportunity_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Retrieve full details of a specific partnership opportunity."""
    is_admin = current_user.get("role") == UserRole.ADMIN.value
    return await partnership_service.get_opportunity_by_id(
        opportunity_id=opportunity_id,
        include_suspended=is_admin,
    )


@router.put(
    "/{opportunity_id}",
    response_model=OpportunityResponse,
    summary="Update partnership opportunity details (Industry Partner owner)",
)
async def update_opportunity(
    opportunity_id: str,
    payload: UpdateOpportunityRequest,
    current_user: dict = Depends(require_role(UserRole.INDUSTRY)),
):
    """Industry partner updates their opportunity description, resources, grant amount, or capacity."""
    return await partnership_service.update_opportunity(
        opportunity_id=opportunity_id,
        industry_user_id=str(current_user["_id"]),
        payload=payload,
    )


@router.patch(
    "/{opportunity_id}/status",
    response_model=OpportunityResponse,
    summary="Toggle opportunity status (Active / Allocated / Closed)",
)
async def update_opportunity_status(
    opportunity_id: str,
    payload: OpportunityStatusUpdateRequest,
    current_user: dict = Depends(require_role(UserRole.INDUSTRY)),
):
    """Industry partner toggles their opportunity status."""
    return await partnership_service.update_opportunity_status(
        opportunity_id=opportunity_id,
        industry_user_id=str(current_user["_id"]),
        new_status=payload.status,
    )


# ── Applications for Specific Opportunity ──────────────────────────────────────

@router.post(
    "/{opportunity_id}/apply",
    response_model=ApplicationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Apply to a partnership opportunity (Student)",
)
async def apply_to_opportunity(
    opportunity_id: str,
    payload: ApplyOpportunityRequest,
    current_user: dict = Depends(require_role(UserRole.STUDENT)),
):
    """Student team applies to an Active partnership opportunity with a pitch message."""
    return await partnership_service.apply_to_opportunity(
        opportunity_id=opportunity_id,
        student_user=current_user,
        payload=payload,
    )


@router.get(
    "/{opportunity_id}/applications",
    response_model=ApplicationListResponse,
    summary="View applications for a specific opportunity (Industry)",
)
async def get_opportunity_applications(
    opportunity_id: str,
    current_user: dict = Depends(require_role(UserRole.INDUSTRY)),
):
    """Industry partner views applications submitted for their specific opportunity."""
    return await partnership_service.get_opportunity_applications(
        opportunity_id=opportunity_id,
        industry_user_id=str(current_user["_id"]),
    )


@router.patch(
    "/applications/{application_id}/status",
    response_model=ApplicationResponse,
    summary="Accept or Reject an application (Industry)",
)
async def update_application_status(
    application_id: str,
    payload: UpdateApplicationStatusRequest,
    current_user: dict = Depends(require_role(UserRole.INDUSTRY)),
):
    """
    Industry partner updates an application's status to Accepted or Rejected.
    Enforces atomic capacity limits and prevents concurrent double-acceptance.
    """
    return await partnership_service.update_application_status(
        application_id=application_id,
        industry_user_id=str(current_user["_id"]),
        payload=payload,
    )
