"""
Analytics & Impact Tracking service (Module 6 - FR-6.4, FR-6.5, FR-6.6).
Aggregates platform-wide metrics across Modules 1–6, Jharkhand district/sector breakdowns,
resolution funnel conversion, innovation/IP outcomes, and CSV export generation.
"""
import csv
import io
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from bson import ObjectId
from fastapi import HTTPException, status

from app.config.database import get_database
from app.models.impact import ImpactRecordType, new_impact_record_document
from app.schemas.analytics_schema import (
    AnalyticsOverviewResponse,
    CreateImpactRecordRequest,
    ImpactRecordResponse,
    ImpactRecordListResponse,
    LabelCountItem,
    FunnelStageItem,
)

JHARKHAND_DISTRICTS = [
    "Ranchi", "Dhanbad", "Jamshedpur", "East Singhbhum", "Bokaro", "Hazaribagh",
    "Deoghar", "Giridih", "Dumka", "Palamu", "Ramgarh", "Chaibasa", "West Singhbhum",
    "Chatra", "Garhwa", "Godda", "Gumla", "Jamtara", "Khunti", "Koderma",
    "Latehar", "Lohardaga", "Pakur", "Sahibganj", "Seraikela", "Simdega",
]


def _extract_district(doc: dict) -> str:
    """Resolve normalized district name from explicit `district` or `location` string."""
    explicit = doc.get("district")
    if explicit and str(explicit).strip():
        return str(explicit).strip()
    loc = str(doc.get("location") or "").strip()
    if not loc:
        return "Unspecified"
    lower_loc = loc.lower()
    for d in JHARKHAND_DISTRICTS:
        if d.lower() in lower_loc:
            return d
    # Take first comma-separated segment as city/district
    return loc.split(",")[0].strip()[:40] or "Unspecified"


def _parse_iso_dt(val: Any) -> Optional[datetime]:
    if isinstance(val, datetime):
        return val if val.tzinfo else val.replace(tzinfo=timezone.utc)
    if isinstance(val, str) and val.strip():
        try:
            dt = datetime.fromisoformat(val.strip().replace("Z", "+00:00"))
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except ValueError:
            return None
    return None


def _in_date_range(doc: dict, dt_from: Optional[datetime], dt_to: Optional[datetime]) -> bool:
    if not dt_from and not dt_to:
        return True
    raw = doc.get("createdAt") or doc.get("created_at") or doc.get("submittedAt")
    doc_dt = _parse_iso_dt(raw)
    if not doc_dt:
        return True
    if dt_from and doc_dt < dt_from:
        return False
    if dt_to and doc_dt > dt_to:
        return False
    return True


def _build_distribution(counts: Dict[str, int], total: int) -> List[LabelCountItem]:
    items = []
    for label, count in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0])):
        pct = round((count / total) * 100, 1) if total > 0 else 0.0
        items.append(LabelCountItem(label=label, count=count, percentage=pct))
    return items


async def _fetch_all(col, limit: int = 2000) -> List[dict]:
    if col is None:
        return []
    try:
        cursor = col.find({})
        if hasattr(cursor, "to_list"):
            return await cursor.to_list(length=limit)
        return [d async for d in cursor]
    except Exception:
        return []


def _doc_to_impact(doc: dict) -> ImpactRecordResponse:
    return ImpactRecordResponse(
        id=str(doc["_id"]),
        title=doc["title"],
        recordType=ImpactRecordType(doc.get("recordType", ImpactRecordType.PILOT_DEPLOYED.value)),
        district=doc.get("district", "Ranchi"),
        category=doc.get("category", "Other"),
        beneficiariesCount=int(doc.get("beneficiariesCount", 0) or 0),
        filingCode=doc.get("filingCode"),
        organizationName=doc.get("organizationName"),
        challengeId=doc.get("challengeId"),
        proposalId=doc.get("proposalId"),
        teamId=doc.get("teamId"),
        notes=doc.get("notes"),
        recordedByName=doc.get("recordedByName"),
        verified=bool(doc.get("verified", True)),
        createdAt=doc.get("createdAt") or datetime.now(timezone.utc),
    )


async def create_impact_record(payload: CreateImpactRecordRequest, current_user: dict) -> ImpactRecordResponse:
    db = get_database()
    doc = new_impact_record_document(
        title=payload.title,
        record_type=payload.recordType,
        district=payload.district,
        category=payload.category,
        beneficiaries_count=payload.beneficiariesCount,
        filing_code=payload.filingCode,
        organization_name=payload.organizationName,
        challenge_id=payload.challengeId,
        proposal_id=payload.proposalId,
        team_id=payload.teamId,
        notes=payload.notes,
        recorded_by_id=str(current_user["_id"]),
        recorded_by_name=current_user.get("name", "User"),
        verified=True,
    )
    res = await db.impact_records.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _doc_to_impact(doc)


async def list_impact_records(
    *,
    district: Optional[str] = None,
    category: Optional[str] = None,
    record_type: Optional[str] = None,
) -> ImpactRecordListResponse:
    db = get_database()
    col = getattr(db, "impact_records", None)
    docs = await _fetch_all(col, limit=500)

    filtered = []
    for d in docs:
        if district and district.lower() not in _extract_district(d).lower():
            continue
        if category and str(d.get("category", "")).lower() != category.lower():
            continue
        if record_type and str(d.get("recordType", "")).lower() != record_type.lower():
            continue
        filtered.append(d)

    filtered.sort(key=lambda x: str(x.get("createdAt", "")), reverse=True)
    return ImpactRecordListResponse(
        records=[_doc_to_impact(d) for d in filtered],
        total=len(filtered),
    )


async def get_analytics_overview(
    *,
    district: Optional[str] = None,
    category: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
) -> AnalyticsOverviewResponse:
    """Compute live analytics across Modules 1–6 with optional district, category, and date filtering."""
    db = get_database()
    dt_from = _parse_iso_dt(date_from) if date_from else None
    dt_to = _parse_iso_dt(date_to) if date_to else None
    if dt_to and date_to and len(date_to.strip()) == 10:
        dt_to = dt_to.replace(hour=23, minute=59, second=59)

    raw_challenges = await _fetch_all(getattr(db, "challenges", None))
    raw_proposals = await _fetch_all(getattr(db, "proposals", None))
    raw_teams = await _fetch_all(getattr(db, "teams", None))
    raw_users = await _fetch_all(getattr(db, "users", None))
    raw_partnerships = await _fetch_all(getattr(db, "partnerships", None))
    raw_applications = await _fetch_all(getattr(db, "partnership_applications", None))
    raw_orgs = await _fetch_all(getattr(db, "organizations", None))
    raw_impacts = await _fetch_all(getattr(db, "impact_records", None))

    # Build challenge lookup for downstream proposal filtering
    challenge_map = {str(c.get("_id")): c for c in raw_challenges if c.get("_id")}

    dist_filter = district.strip().lower() if district and district.strip() and district.lower() != "all" else None
    cat_filter = category.strip().lower() if category and category.strip() and category.lower() != "all" else None

    # Filter challenges
    challenges = []
    for ch in raw_challenges:
        if not _in_date_range(ch, dt_from, dt_to):
            continue
        ch_dist = _extract_district(ch).lower()
        ch_cat = str(ch.get("category") or "Other").lower()
        if dist_filter and dist_filter not in ch_dist:
            continue
        if cat_filter and ch_cat != cat_filter:
            continue
        challenges.append(ch)

    matched_challenge_ids = {str(c.get("_id")) for c in challenges}

    # Filter proposals
    proposals = []
    for p in raw_proposals:
        if not _in_date_range(p, dt_from, dt_to):
            continue
        p_cat = str(p.get("challengeCategory") or "Other").lower()
        p_ch_id = str(p.get("challengeId") or "")
        linked_ch = challenge_map.get(p_ch_id)
        if dist_filter:
            if linked_ch:
                if dist_filter not in _extract_district(linked_ch).lower():
                    continue
            else:
                continue
        if cat_filter and p_cat != cat_filter:
            continue
        proposals.append(p)

    # Filter teams (when challenge filter active, match linked challenges)
    teams = []
    for t in raw_teams:
        if not _in_date_range(t, dt_from, dt_to):
            continue
        if (dist_filter or cat_filter) and str(t.get("challenge_id") or t.get("challengeId") or "") not in matched_challenge_ids:
            continue
        teams.append(t)

    # Filter partnerships
    partnerships = []
    for opp in raw_partnerships:
        if not _in_date_range(opp, dt_from, dt_to):
            continue
        if dist_filter and dist_filter not in str(opp.get("district") or "").lower():
            continue
        if cat_filter and not any(str(c).lower() == cat_filter for c in opp.get("targetCategories", [])):
            continue
        partnerships.append(opp)

    # Filter impact records
    impacts = []
    for imp in raw_impacts:
        if not _in_date_range(imp, dt_from, dt_to):
            continue
        if dist_filter and dist_filter not in _extract_district(imp).lower():
            continue
        if cat_filter and str(imp.get("category", "")).lower() != cat_filter:
            continue
        impacts.append(imp)

    # Aggregations
    ch_cat_counts: Dict[str, int] = {}
    ch_dist_counts: Dict[str, int] = {}
    ch_status_counts: Dict[str, int] = {}
    total_upvotes = 0

    for ch in challenges:
        c_cat = ch.get("category") or "Other"
        c_dist = _extract_district(ch)
        c_stat = str(ch.get("status") or "draft").lower()
        ch_cat_counts[c_cat] = ch_cat_counts.get(c_cat, 0) + 1
        ch_dist_counts[c_dist] = ch_dist_counts.get(c_dist, 0) + 1
        ch_status_counts[c_stat] = ch_status_counts.get(c_stat, 0) + 1
        total_upvotes += len(ch.get("upvotes", [])) if isinstance(ch.get("upvotes"), list) else int(ch.get("upvotesCount", 0) or 0)

    prop_status_counts: Dict[str, int] = {}
    scored_totals: List[float] = []
    for p in proposals:
        st = str(p.get("status") or "draft").lower()
        prop_status_counts[st] = prop_status_counts.get(st, 0) + 1
        rs = p.get("reviewSummary") or {}
        if rs.get("reviewCount", 0) > 0 and rs.get("totalScore") is not None:
            scored_totals.append(float(rs["totalScore"]))

    user_role_counts: Dict[str, int] = {}
    pending_approvals = 0
    verified_users = 0
    for u in raw_users:
        r = str(u.get("role") or "citizen").lower()
        user_role_counts[r] = user_role_counts.get(r, 0) + 1
        if u.get("approval_status") == "pending":
            pending_approvals += 1
        if u.get("is_verified") or u.get("approval_status") == "approved":
            verified_users += 1

    part_type_counts: Dict[str, int] = {}
    total_pledged_grant = 0.0
    active_partnerships = 0
    accepted_team_slots = 0
    for opp in partnerships:
        otype = opp.get("type") or "Mentorship"
        part_type_counts[otype] = part_type_counts.get(otype, 0) + 1
        total_pledged_grant += float(opp.get("grantAmount", 0.0) or 0.0)
        if opp.get("status") == "Active":
            active_partnerships += 1
        accepted_team_slots += int(opp.get("acceptedTeamsCount", 0) or 0)

    published_ch_count = (
        ch_status_counts.get("published", 0)
        + ch_status_counts.get("in_progress", 0)
        + ch_status_counts.get("resolved", 0)
    )
    resolved_ch_count = ch_status_counts.get("resolved", 0)
    submitted_prop_count = (
        prop_status_counts.get("submitted", 0)
        + prop_status_counts.get("under_review", 0)
        + prop_status_counts.get("accepted", 0)
        + prop_status_counts.get("rejected", 0)
    )
    accepted_prop_count = prop_status_counts.get("accepted", 0)
    resolution_rate = round((resolved_ch_count / published_ch_count) * 100, 1) if published_ch_count > 0 else 0.0
    avg_proposal_score = round(sum(scored_totals) / len(scored_totals), 1) if scored_totals else 0.0

    # Funnel stages
    base_count = max(len(challenges), 1)
    funnel = [
        FunnelStageItem(stage="Challenges Reported", count=len(challenges), conversionPct=100.0 if challenges else 0.0),
        FunnelStageItem(stage="Verified & Published", count=published_ch_count, conversionPct=round((published_ch_count / base_count) * 100, 1) if challenges else 0.0),
        FunnelStageItem(stage="Teams Formed", count=len(teams), conversionPct=round((len(teams) / base_count) * 100, 1) if challenges else 0.0),
        FunnelStageItem(stage="Proposals Submitted", count=submitted_prop_count, conversionPct=round((submitted_prop_count / base_count) * 100, 1) if challenges else 0.0),
        FunnelStageItem(stage="Accepted Prototypes", count=accepted_prop_count, conversionPct=round((accepted_prop_count / base_count) * 100, 1) if challenges else 0.0),
        FunnelStageItem(stage="Resolved Challenges", count=resolved_ch_count, conversionPct=round((resolved_ch_count / base_count) * 100, 1) if challenges else 0.0),
    ]

    # Impact & IP summary (strictly aggregated from recorded database data—zero synthetic multipliers)
    patents_filed = sum(1 for i in impacts if i.get("recordType") == ImpactRecordType.PATENT_IP.value)
    startups_incubated = sum(1 for i in impacts if i.get("recordType") == ImpactRecordType.STARTUP_INCUBATED.value)
    pilots_deployed = sum(1 for i in impacts if i.get("recordType") == ImpactRecordType.PILOT_DEPLOYED.value)
    explicit_beneficiaries = sum(int(i.get("beneficiariesCount", 0) or 0) for i in impacts)
    verified_orgs = sum(1 for o in raw_orgs if o.get("isVerified") and not o.get("isSuspended"))

    impact_summary = {
        "patentsFiled": patents_filed,
        "startupsIncubated": startups_incubated,
        "pilotsDeployed": pilots_deployed,
        "estimatedBeneficiaries": explicit_beneficiaries,
        "explicitBeneficiaries": explicit_beneficiaries,
        "totalImpactRecords": len(impacts),
        "verifiedOrganizations": verified_orgs,
    }

    kpis = {
        "totalUsers": len(raw_users),
        "verifiedUsers": verified_users,
        "pendingApprovals": pending_approvals,
        "totalChallenges": len(challenges),
        "publishedChallenges": published_ch_count,
        "resolvedChallenges": resolved_ch_count,
        "resolutionRatePct": resolution_rate,
        "totalTeams": len(teams),
        "totalProposals": len(proposals),
        "acceptedProposals": accepted_prop_count,
        "averageProposalScore": avg_proposal_score,
        "totalPartnerships": len(partnerships),
        "activePartnerships": active_partnerships,
        "totalApplications": len(raw_applications),
        "acceptedPartnershipTeams": accepted_team_slots,
        "totalPledgedGrantInr": round(total_pledged_grant, 2),
        "totalOrganizations": len(raw_orgs),
        "totalUpvotes": total_upvotes,
    }

    return AnalyticsOverviewResponse(
        filters={
            "district": district,
            "category": category,
            "dateFrom": date_from,
            "dateTo": date_to,
        },
        kpis=kpis,
        challengesByCategory=_build_distribution(ch_cat_counts, len(challenges)),
        challengesByDistrict=_build_distribution(ch_dist_counts, len(challenges)),
        challengesByStatus=_build_distribution(ch_status_counts, len(challenges)),
        proposalsByStatus=_build_distribution(prop_status_counts, len(proposals)),
        usersByRole=_build_distribution(user_role_counts, len(raw_users)),
        partnershipsByType=_build_distribution(part_type_counts, len(partnerships)),
        resolutionFunnel=funnel,
        impactSummary=impact_summary,
        generatedAt=datetime.now(timezone.utc),
    )


async def export_analytics_csv(
    *,
    district: Optional[str] = None,
    category: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
) -> str:
    """Render filtered analytics summary & breakdowns as a clean CSV report (FR-6.6)."""
    overview = await get_analytics_overview(
        district=district,
        category=category,
        date_from=date_from,
        date_to=date_to,
    )

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["JanSetu (SocioSolve-AI) - Societal Innovation Impact Analytics Report"])
    writer.writerow(["Generated At (UTC)", overview.generatedAt.isoformat()])
    writer.writerow(["Filters", f"District={district or 'All'} | Category={category or 'All'} | From={date_from or 'Any'} | To={date_to or 'Any'}"])
    writer.writerow([])

    writer.writerow(["Section: Platform KPIs", "Value"])
    for k, v in overview.kpis.items():
        writer.writerow([k, v])
    writer.writerow([])

    writer.writerow(["Section: Innovation & IP Outcomes", "Value"])
    for k, v in overview.impactSummary.items():
        writer.writerow([k, v])
    writer.writerow([])

    writer.writerow(["Section: District Breakdown", "Challenges Count", "Percentage (%)"])
    for item in overview.challengesByDistrict:
        writer.writerow([item.label, item.count, item.percentage])
    writer.writerow([])

    writer.writerow(["Section: Sector / Category Breakdown", "Challenges Count", "Percentage (%)"])
    for item in overview.challengesByCategory:
        writer.writerow([item.label, item.count, item.percentage])
    writer.writerow([])

    writer.writerow(["Section: Resolution Funnel", "Count", "Conversion (%)"])
    for stage in overview.resolutionFunnel:
        writer.writerow([stage.stage, stage.count, stage.conversionPct])

    return output.getvalue()


async def get_impact_record_by_id(record_id: str) -> ImpactRecordResponse:
    """Retrieve a single impact / IP milestone record by ID."""
    db = get_database()
    if not ObjectId.is_valid(record_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid impact record ID.")
    doc = await db.impact_records.find_one({"_id": ObjectId(record_id)})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Impact record not found.")
    return _doc_to_impact(doc)


async def verify_impact_record(record_id: str, verified: bool) -> ImpactRecordResponse:
    """Admin verification toggle for an innovation/IP/impact record."""
    db = get_database()
    if not ObjectId.is_valid(record_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid impact record ID.")
    oid = ObjectId(record_id)
    doc = await db.impact_records.find_one({"_id": oid})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Impact record not found.")
    await db.impact_records.update_one(
        {"_id": oid},
        {"$set": {"verified": bool(verified), "updatedAt": datetime.now(timezone.utc)}},
    )
    return _doc_to_impact(await db.impact_records.find_one({"_id": oid}))


def _pdf_escape(text: str) -> str:
    safe = text.encode("latin-1", "replace").decode("latin-1")
    return safe.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _build_pdf_document(lines: List[str]) -> bytes:
    """Build a valid multi-line single/multi-page PDF 1.4 binary document using standard Helvetica."""
    lines_per_page = 48
    pages_lines = [lines[i:i + lines_per_page] for i in range(0, max(1, len(lines)), lines_per_page)]
    objects: List[bytes] = []

    # 1: Catalog, 2: Pages, 3: Font (placeholders appended cleanly below)
    font_obj_num = 3
    page_obj_nums: List[int] = []
    content_obj_nums: List[int] = []

    next_obj_num = 4
    for _ in pages_lines:
        page_obj_nums.append(next_obj_num)
        content_obj_nums.append(next_obj_num + 1)
        next_obj_num += 2

    kids_refs = " ".join(f"{n} 0 R" for n in page_obj_nums)
    objects.append(b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")
    objects.append(f"2 0 obj\n<< /Type /Pages /Kids [{kids_refs}] /Count {len(page_obj_nums)} >>\nendobj\n".encode("ascii"))
    objects.append(f"{font_obj_num} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n".encode("ascii"))

    for idx, page_lines in enumerate(pages_lines):
        p_num = page_obj_nums[idx]
        c_num = content_obj_nums[idx]
        stream_cmds = ["BT", "/F1 10 Tf", "50 760 Td", "14 TL"]
        for line_idx, line in enumerate(page_lines):
            escaped = _pdf_escape(line[:105])
            if line_idx == 0:
                stream_cmds.append(f"({escaped}) Tj")
            else:
                stream_cmds.append(f"T* ({escaped}) Tj")
        stream_cmds.append("ET")
        stream_bytes = "\n".join(stream_cmds).encode("latin-1", "replace")

        objects.append(
            f"{p_num} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 {font_obj_num} 0 R >> >> /Contents {c_num} 0 R >>\nendobj\n".encode("ascii")
        )
        objects.append(
            f"{c_num} 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream\nendobj\n"
        )

    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(out))
        out.extend(obj)

    xref_pos = len(out)
    out.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    out.extend(
        f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return bytes(out)


async def export_analytics_pdf(
    *,
    district: Optional[str] = None,
    category: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
) -> bytes:
    """Render filtered analytics & impact report as a valid downloadable PDF binary (FR-6.6)."""
    overview = await get_analytics_overview(
        district=district,
        category=category,
        date_from=date_from,
        date_to=date_to,
    )
    lines = [
        "JanSetu (SocioSolve-AI) - District & Sector Impact Analytics Report",
        f"Generated At (UTC): {overview.generatedAt.isoformat()}",
        f"Filters: District={district or 'All'} | Sector={category or 'All'} | From={date_from or 'Any'} | To={date_to or 'Any'}",
        "-" * 78,
        "PLATFORM KPIs:",
        f"  Total Users: {overview.kpis.get('totalUsers', 0)} | Verified Users: {overview.kpis.get('verifiedUsers', 0)} | Pending Approvals: {overview.kpis.get('pendingApprovals', 0)}",
        f"  Challenges: {overview.kpis.get('totalChallenges', 0)} total | {overview.kpis.get('publishedChallenges', 0)} published | {overview.kpis.get('resolvedChallenges', 0)} resolved ({overview.kpis.get('resolutionRatePct', 0)}%)",
        f"  Teams: {overview.kpis.get('totalTeams', 0)} | Proposals: {overview.kpis.get('totalProposals', 0)} ({overview.kpis.get('acceptedProposals', 0)} accepted)",
        f"  Partnerships: {overview.kpis.get('totalPartnerships', 0)} total ({overview.kpis.get('activePartnerships', 0)} active) | Pledged Grants (INR): {overview.kpis.get('totalPledgedGrantInr', 0)}",
        f"  Organizations: {overview.kpis.get('totalOrganizations', 0)} | Verified Orgs: {overview.impactSummary.get('verifiedOrganizations', 0)}",
        "",
        "INNOVATION, IP & SOCIETAL IMPACT OUTCOMES:",
        f"  Patents / IPs Filed: {overview.impactSummary.get('patentsFiled', 0)} | Startups Incubated: {overview.impactSummary.get('startupsIncubated', 0)}",
        f"  Pilots Deployed: {overview.impactSummary.get('pilotsDeployed', 0)} | Beneficiaries Reached: {overview.impactSummary.get('estimatedBeneficiaries', 0)}",
        "",
        "DISTRICT BREAKDOWN:",
    ]
    if overview.challengesByDistrict:
        for d in overview.challengesByDistrict:
            lines.append(f"  - {d.label}: {d.count} ({d.percentage}%)")
    else:
        lines.append("  - No matching district records")

    lines.append("")
    lines.append("SECTOR / CATEGORY BREAKDOWN:")
    if overview.challengesByCategory:
        for c in overview.challengesByCategory:
            lines.append(f"  - {c.label}: {c.count} ({c.percentage}%)")
    else:
        lines.append("  - No matching sector records")

    lines.append("")
    lines.append("RESOLUTION FUNNEL:")
    for st in overview.resolutionFunnel:
        lines.append(f"  - {st.stage}: {st.count} ({st.conversionPct}%)")

    return _build_pdf_document(lines)
