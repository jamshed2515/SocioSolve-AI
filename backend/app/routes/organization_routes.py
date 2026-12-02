"""
API routes for Module 6: Organization Directory & Profiles (FR-6.1).
Mounted at /api/organizations.
"""
from fastapi import APIRouter, Depends, Query, status
from typing import Optional

from app.middleware.auth_middleware import get_current_user, require_role
from app.models.user import UserRole
from app.schemas.organization_schema import (
    OrganizationUpsertRequest,
    OrganizationUpdateRequest,
    OrganizationVerifyRequest,
    OrganizationResponse,
    OrganizationListResponse,
)
from app.services import organization_service

router = APIRouter()


@router.get(
    "",
    response_model=OrganizationListResponse,
    summary="Browse participating Universities, Industry Partners, Startups, MSMEs & CSR Organizations",
)
async def list_organizations(
    orgType: Optional[str] = Query(None, description="Filter by type: HEI, INDUSTRY, STARTUP, MSME, CSR, GOV_DEPT, NGO"),
    district: Optional[str] = Query(None, description="Filter by district"),
    verifiedOnly: bool = Query(False, description="Only verified organizations"),
    includeSuspended: bool = Query(False, description="Admin only: include suspended organizations"),
    search: Optional[str] = Query(None, description="Search by organization name, district, or description"),
    current_user: dict = Depends(get_current_user),
):
    allow_suspended = includeSuspended and current_user.get("role") == UserRole.ADMIN.value
    return await organization_service.list_organizations(
        org_type=orgType,
        district=district,
        verified_only=verifiedOnly,
        include_suspended=allow_suspended,
        search=search,
    )


@router.get(
    "/me",
    response_model=Optional[OrganizationResponse],
    summary="Get my organization directory profile",
)
async def get_my_organization(
    current_user: dict = Depends(require_role(UserRole.UNIVERSITY, UserRole.INDUSTRY, UserRole.ADMIN, require_approval=False)),
):
    return await organization_service.get_my_organization(current_user)


@router.put(
    "/me",
    response_model=OrganizationResponse,
    summary="Create or update my organization directory profile",
)
async def upsert_my_organization(
    payload: OrganizationUpsertRequest,
    current_user: dict = Depends(require_role(UserRole.UNIVERSITY, UserRole.INDUSTRY, UserRole.ADMIN, require_approval=False)),
):
    return await organization_service.upsert_my_organization(current_user, payload)


@router.post(
    "",
    response_model=OrganizationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register an organization profile (University, Industry, NGO/Citizen, or Admin)",
)
async def create_organization(
    payload: OrganizationUpsertRequest,
    current_user: dict = Depends(
        require_role(UserRole.ADMIN, UserRole.UNIVERSITY, UserRole.INDUSTRY, UserRole.CITIZEN, require_approval=False)
    ),
):
    return await organization_service.create_organization_admin(current_user, payload)


@router.get(
    "/{org_id}",
    response_model=OrganizationResponse,
    summary="Get organization profile details by ID",
)
async def get_organization_details(
    org_id: str,
    current_user: dict = Depends(get_current_user),
):
    is_admin = current_user.get("role") == UserRole.ADMIN.value
    return await organization_service.get_organization_by_id(org_id, include_suspended=is_admin)


@router.put(
    "/{org_id}",
    response_model=OrganizationResponse,
    summary="Update organization profile (Owner or Admin)",
)
async def update_organization_details(
    org_id: str,
    payload: OrganizationUpdateRequest,
    current_user: dict = Depends(get_current_user),
):
    return await organization_service.update_organization(org_id, payload, current_user)


@router.patch(
    "/{org_id}/verify",
    response_model=OrganizationResponse,
    summary="Verify or suspend an organization (Admin)",
)
async def verify_organization(
    org_id: str,
    payload: OrganizationVerifyRequest,
    _: dict = Depends(require_role(UserRole.ADMIN)),
):
    return await organization_service.verify_organization(org_id, payload)
