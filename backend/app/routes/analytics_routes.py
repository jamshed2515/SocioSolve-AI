"""
API routes for Module 6: District & Sector Impact Analytics and IP Tracking (FR-6.4, FR-6.5, FR-6.6).
Mounted at /api/analytics.
"""
from fastapi import APIRouter, Depends, Query, Response, status
from typing import Optional

from app.middleware.auth_middleware import require_role
from app.models.user import UserRole
from app.schemas.analytics_schema import (
    AnalyticsOverviewResponse,
    CreateImpactRecordRequest,
    ImpactRecordResponse,
    ImpactRecordListResponse,
)
from app.services import analytics_service

router = APIRouter()

ANALYTICS_VIEWERS = (UserRole.ADMIN, UserRole.UNIVERSITY, UserRole.INDUSTRY)


@router.get(
    "/overview",
    response_model=AnalyticsOverviewResponse,
    summary="Get district, sector, funnel & societal impact analytics",
)
async def get_analytics_overview(
    district: Optional[str] = Query(None, description="Filter by district (e.g. Ranchi, Dhanbad)"),
    category: Optional[str] = Query(None, description="Filter by challenge sector/category"),
    date_from: Optional[str] = Query(None, description="ISO start date (YYYY-MM-DD)"),
    date_to: Optional[str] = Query(None, description="ISO end date (YYYY-MM-DD)"),
    _: dict = Depends(require_role(*ANALYTICS_VIEWERS)),
):
    return await analytics_service.get_analytics_overview(
        district=district,
        category=category,
        date_from=date_from,
        date_to=date_to,
    )


@router.get(
    "/export",
    summary="Export filtered analytics summary report as CSV",
)
async def export_analytics_report(
    district: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    _: dict = Depends(require_role(*ANALYTICS_VIEWERS)),
):
    csv_text = await analytics_service.export_analytics_csv(
        district=district,
        category=category,
        date_from=date_from,
        date_to=date_to,
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={
            "Content-Disposition": 'attachment; filename="sociosolve-analytics-report.csv"'
        },
    )


@router.get(
    "/impact-records",
    response_model=ImpactRecordListResponse,
    summary="List Innovation, Patent/IP, Startup & Impact milestone records",
)
async def list_impact_records(
    district: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    recordType: Optional[str] = Query(None),
    _: dict = Depends(require_role(*ANALYTICS_VIEWERS)),
):
    return await analytics_service.list_impact_records(
        district=district,
        category=category,
        record_type=recordType,
    )


@router.post(
    "/impact-records",
    response_model=ImpactRecordResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record a new Patent/IP filing, Startup incubation, Pilot deployment, or Impact milestone",
)
async def create_impact_record(
    payload: CreateImpactRecordRequest,
    current_user: dict = Depends(require_role(*ANALYTICS_VIEWERS)),
):
    return await analytics_service.create_impact_record(payload, current_user)
