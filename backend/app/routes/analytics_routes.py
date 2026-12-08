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
    summary="Export filtered analytics & impact report (CSV or PDF)",
)
async def export_analytics_report(
    format: str = Query("csv", pattern="^(csv|pdf)$", description="Export format: csv or pdf"),
    district: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    _: dict = Depends(require_role(*ANALYTICS_VIEWERS)),
):
    if format == "pdf":
        pdf_bytes = await analytics_service.export_analytics_pdf(
            district=district,
            category=category,
            date_from=date_from,
            date_to=date_to,
        )
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": 'attachment; filename="sociosolve-analytics-report.pdf"'
            },
        )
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
    "/export/pdf",
    summary="Export filtered analytics & impact report directly as PDF",
)
async def export_analytics_pdf_report(
    district: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    _: dict = Depends(require_role(*ANALYTICS_VIEWERS)),
):
    pdf_bytes = await analytics_service.export_analytics_pdf(
        district=district,
        category=category,
        date_from=date_from,
        date_to=date_to,
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="sociosolve-analytics-report.pdf"'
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


@router.get(
    "/impact-records/{record_id}",
    response_model=ImpactRecordResponse,
    summary="Get details of a single Impact / IP record",
)
async def get_impact_record_details(
    record_id: str,
    _: dict = Depends(require_role(*ANALYTICS_VIEWERS)),
):
    return await analytics_service.get_impact_record_by_id(record_id)


@router.patch(
    "/impact-records/{record_id}/verify",
    response_model=ImpactRecordResponse,
    summary="Verify or unverify an Impact / IP record (Admin)",
)
async def verify_impact_record(
    record_id: str,
    verified: bool = Query(True),
    _: dict = Depends(require_role(UserRole.ADMIN)),
):
    return await analytics_service.verify_impact_record(record_id, verified)
