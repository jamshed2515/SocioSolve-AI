"""
Partnership service – business logic for Module 6: Industry Partnerships.
Handles opportunity CRUD, Module 3 team-linked application processing, validation,
suspension visibility filtering, and atomic CAS status updates.
"""
from typing import Optional, List
from datetime import datetime, timezone
from bson import ObjectId
from fastapi import HTTPException, status
import logging
import pymongo.errors

from app.config.database import get_database
from app.models.partnership import (
    OpportunityType,
    OpportunityStatus,
    ApplicationStatus,
    new_partnership_document,
    new_application_document,
)
from app.models.user import ApprovalStatus, is_active
from app.schemas.partnership_schema import (
    CreateOpportunityRequest,
    UpdateOpportunityRequest,
    OpportunityResponse,
    OpportunityListResponse,
    ApplyOpportunityRequest,
    ApplicationResponse,
    ApplicationListResponse,
    UpdateApplicationStatusRequest,
)

logger = logging.getLogger(__name__)


def _parse_object_id(id_str: str, entity_name: str = "Resource") -> ObjectId:
    """Validate and parse a MongoDB ObjectId string. Raises HTTP 400 if invalid."""
    if not ObjectId.is_valid(id_str):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {entity_name} ID format.",
        )
    return ObjectId(id_str)


def _doc_to_opportunity(doc: dict) -> OpportunityResponse:
    return OpportunityResponse(
        id=str(doc["_id"]),
        industryUserId=str(doc["industryUserId"]),
        industryName=doc.get("industryName", "Industry Partner"),
        organizationName=doc.get("organizationName", "Partner Organization"),
        organizationWebsite=doc.get("organizationWebsite"),
        title=doc["title"],
        description=doc["description"],
        type=OpportunityType(doc["type"]),
        targetCategories=doc.get("targetCategories", []),
        resourcesOffered=doc.get("resourcesOffered", []),
        grantAmount=float(doc.get("grantAmount", 0.0) or 0.0),
        district=doc.get("district"),
        deadline=doc.get("deadline"),
        maxTeams=doc.get("maxTeams", 3),
        acceptedTeamsCount=doc.get("acceptedTeamsCount", 0),
        status=OpportunityStatus(doc.get("status", OpportunityStatus.ACTIVE.value)),
        moderationNote=doc.get("moderationNote"),
        createdAt=doc["createdAt"],
        updatedAt=doc.get("updatedAt", doc["createdAt"]),
    )


def _doc_to_application(doc: dict) -> ApplicationResponse:
    return ApplicationResponse(
        id=str(doc["_id"]),
        partnershipId=str(doc["partnershipId"]),
        partnershipTitle=doc.get("partnershipTitle", ""),
        applicantUserId=str(doc["applicantUserId"]),
        applicantName=doc.get("applicantName", "Student"),
        applicantEmail=doc.get("applicantEmail", ""),
        teamName=doc.get("teamName", "Team"),
        teamId=str(doc["teamId"]) if doc.get("teamId") else None,
        proposalId=str(doc["proposalId"]) if doc.get("proposalId") else None,
        message=doc["message"],
        status=ApplicationStatus(doc.get("status", ApplicationStatus.PENDING.value)),
        feedback=doc.get("feedback"),
        createdAt=doc["createdAt"],
        updatedAt=doc.get("updatedAt", doc["createdAt"]),
    )


async def _notify_user(db, *, user_id: str, title: str, message: str, event_type: str, reference_id: str):
    """Best-effort workflow notification compatible with DashboardLayout & Module 4."""
    notif_col = getattr(db, "notifications", None)
    if notif_col is None or not user_id:
        return
    try:
        await notif_col.insert_one({
            "userId": str(user_id),
            "title": title,
            "message": message,
            "type": event_type,
            "referenceId": str(reference_id),
            "isRead": False,
            "createdAt": datetime.now(timezone.utc),
        })
    except Exception:
        pass


async def _is_partner_account_suspended(db, industry_user_id) -> bool:
    """Check if the owning partner user has been deactivated or rejected by an admin."""
    users_col = getattr(db, "users", None)
    if users_col is None:
        return False
    try:
        uid = industry_user_id if isinstance(industry_user_id, ObjectId) else ObjectId(str(industry_user_id))
        owner = await users_col.find_one({"_id": uid})
        if not owner:
            return False
        if not is_active(owner):
            return True
        if owner.get("approval_status") == ApprovalStatus.REJECTED.value:
            return True
    except Exception:
        return False
    return False


# ── Opportunity Operations ────────────────────────────────────────────────────

async def create_opportunity(user: dict, payload: CreateOpportunityRequest) -> OpportunityResponse:
    """Create a new partnership opportunity by an authenticated Industry partner."""
    db = get_database()

    org_data = user.get("organization") or {}
    org_name = org_data.get("name") or user.get("name") or "Industry Partner"
    org_website = org_data.get("website")

    doc = new_partnership_document(
        industry_user_id=str(user["_id"]),
        industry_name=user.get("name", "Industry Partner"),
        organization_name=org_name,
        title=payload.title,
        description=payload.description,
        opportunity_type=payload.type,
        target_categories=payload.targetCategories,
        resources_offered=payload.resourcesOffered,
        max_teams=payload.maxTeams,
        organization_website=org_website,
        grant_amount=payload.grantAmount,
        district=payload.district,
        deadline=payload.deadline,
    )

    result = await db.partnerships.insert_one(doc)
    doc["_id"] = result.inserted_id

    logger.info("New partnership opportunity created: '%s' by %s", payload.title, user.get("email"))
    return _doc_to_opportunity(doc)


async def get_opportunities(
    opportunity_type: Optional[str] = None,
    category: Optional[str] = None,
    status_filter: Optional[str] = None,
    district: Optional[str] = None,
    search: Optional[str] = None,
    include_suspended: bool = False,
) -> OpportunityListResponse:
    """Retrieve available partnership opportunities with optional filtering."""
    db = get_database()
    query: dict = {}

    if status_filter:
        query["status"] = status_filter
    elif not include_suspended:
        query["status"] = {"$ne": OpportunityStatus.SUSPENDED.value}

    if opportunity_type:
        query["type"] = opportunity_type
    if category:
        query["targetCategories"] = {"$in": [category]}
    if district:
        query["district"] = {"$regex": district, "$options": "i"}
    if search:
        query["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
            {"organizationName": {"$regex": search, "$options": "i"}},
        ]

    cursor = db.partnerships.find(query).sort("createdAt", -1)
    items = await cursor.to_list(length=200)

    if not include_suspended:
        visible_items = []
        suspended_cache = {}
        for doc in items:
            uid_str = str(doc.get("industryUserId", ""))
            if uid_str not in suspended_cache:
                suspended_cache[uid_str] = await _is_partner_account_suspended(db, doc.get("industryUserId"))
            if not suspended_cache[uid_str]:
                visible_items.append(doc)
        items = visible_items

    opportunities = [_doc_to_opportunity(doc) for doc in items]
    return OpportunityListResponse(opportunities=opportunities, total=len(opportunities))


async def get_opportunity_by_id(opportunity_id: str, include_suspended: bool = False) -> OpportunityResponse:
    """Get single opportunity details by ID."""
    db = get_database()
    oid = _parse_object_id(opportunity_id, "Opportunity")

    doc = await db.partnerships.find_one({"_id": oid})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Partnership opportunity not found.")

    if not include_suspended:
        if doc.get("status") == OpportunityStatus.SUSPENDED.value or await _is_partner_account_suspended(db, doc.get("industryUserId")):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="This partnership opportunity is currently unavailable.",
            )

    return _doc_to_opportunity(doc)


async def get_my_opportunities(industry_user_id: str) -> OpportunityListResponse:
    """Get all opportunities created by the authenticated industry partner."""
    db = get_database()
    uid = _parse_object_id(industry_user_id, "User")

    cursor = db.partnerships.find({"industryUserId": uid}).sort("createdAt", -1)
    items = await cursor.to_list(length=100)
    opportunities = [_doc_to_opportunity(doc) for doc in items]

    return OpportunityListResponse(opportunities=opportunities, total=len(opportunities))


async def update_opportunity(
    opportunity_id: str,
    industry_user_id: str,
    payload: UpdateOpportunityRequest,
) -> OpportunityResponse:
    """Update partnership opportunity fields. Only creator can edit; enforces maxTeams >= acceptedTeamsCount."""
    db = get_database()
    oid = _parse_object_id(opportunity_id, "Opportunity")
    uid = _parse_object_id(industry_user_id, "User")

    opportunity = await db.partnerships.find_one({"_id": oid})
    if not opportunity:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Opportunity not found.")

    if opportunity["industryUserId"] != uid:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to update this opportunity.",
        )

    if opportunity.get("status") == OpportunityStatus.SUSPENDED.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Suspended opportunities cannot be edited until restored by an administrator.",
        )

    updates: dict = {"updatedAt": datetime.now(timezone.utc)}
    if payload.title is not None:
        updates["title"] = payload.title.strip()
    if payload.description is not None:
        updates["description"] = payload.description.strip()
    if payload.type is not None:
        updates["type"] = payload.type.value
    if payload.targetCategories is not None:
        updates["targetCategories"] = [c.strip() for c in payload.targetCategories if c and c.strip()]
    if payload.resourcesOffered is not None:
        updates["resourcesOffered"] = [r.strip() for r in payload.resourcesOffered if r and r.strip()]
    if payload.grantAmount is not None:
        updates["grantAmount"] = float(payload.grantAmount)
    if payload.district is not None:
        updates["district"] = payload.district.strip() or None
    if payload.deadline is not None:
        updates["deadline"] = payload.deadline.strip() or None
    if payload.maxTeams is not None:
        accepted = int(opportunity.get("acceptedTeamsCount", 0) or 0)
        if payload.maxTeams < accepted:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"maxTeams ({payload.maxTeams}) cannot be less than already accepted teams ({accepted}).",
            )
        updates["maxTeams"] = int(payload.maxTeams)

    await db.partnerships.update_one({"_id": oid}, {"$set": updates})
    updated = await db.partnerships.find_one({"_id": oid})
    return _doc_to_opportunity(updated)


async def update_opportunity_status(
    opportunity_id: str, industry_user_id: str, new_status: OpportunityStatus
) -> OpportunityResponse:
    """Toggle opportunity status (Active/Allocated/Closed). Only creator can update."""
    db = get_database()
    oid = _parse_object_id(opportunity_id, "Opportunity")
    uid = _parse_object_id(industry_user_id, "User")

    opportunity = await db.partnerships.find_one({"_id": oid})
    if not opportunity:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Opportunity not found.")

    if opportunity["industryUserId"] != uid:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to update this opportunity.",
        )

    if opportunity.get("status") == OpportunityStatus.SUSPENDED.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This opportunity was suspended by an administrator and cannot be reopened without admin review.",
        )

    if new_status == OpportunityStatus.SUSPENDED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Partners cannot suspend their own opportunity; use Closed instead.",
        )

    now = datetime.now(timezone.utc)
    await db.partnerships.update_one(
        {"_id": oid},
        {"$set": {"status": new_status.value, "updatedAt": now}},
    )

    updated = await db.partnerships.find_one({"_id": oid})
    return _doc_to_opportunity(updated)


# ── Application Operations ────────────────────────────────────────────────────

async def _validate_team_link(db, team_id_str: str, student_user: dict) -> Optional[dict]:
    """Validate optional Module 3 teamId and membership."""
    teams_col = getattr(db, "teams", None)
    if teams_col is None:
        return None
    team_oid = _parse_object_id(team_id_str, "Team")
    team_doc = await teams_col.find_one({"_id": team_oid})
    if not team_doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected team not found.")

    uid_str = str(student_user["_id"])
    uid_oid = student_user["_id"]
    is_member = (
        str(team_doc.get("leader_id", "")) == uid_str
        or str(team_doc.get("leaderId", "")) == uid_str
        or any(
            str(m.get("user_id") or m.get("userId") or "") == uid_str
            for m in team_doc.get("members", [])
            if isinstance(m, dict)
        )
        or uid_oid in team_doc.get("memberIds", [])
        or uid_str in team_doc.get("memberIds", [])
    )
    if not is_member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must be a member or leader of the selected team to apply on its behalf.",
        )
    return team_doc


async def apply_to_opportunity(
    opportunity_id: str, student_user: dict, payload: ApplyOpportunityRequest
) -> ApplicationResponse:
    """
    Submit an application to a partnership opportunity by a student team.
    Supports both linked Module 3 teams (validated on teamId) and manual team names.
    """
    db = get_database()
    oid = _parse_object_id(opportunity_id, "Opportunity")
    student_id = student_user["_id"]

    # 1. Verify opportunity exists, owner is active, and opportunity is Active
    opportunity = await db.partnerships.find_one({"_id": oid})
    if not opportunity:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Partnership opportunity not found.")

    if await _is_partner_account_suspended(db, opportunity.get("industryUserId")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This partnership opportunity is no longer available.",
        )

    if opportunity.get("status") != OpportunityStatus.ACTIVE.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This partnership opportunity is closed and is no longer accepting applications.",
        )

    # 2. Check team capacity limit
    accepted_count = opportunity.get("acceptedTeamsCount", 0)
    max_teams = opportunity.get("maxTeams", 3)
    if accepted_count >= max_teams:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This opportunity has reached its maximum accepted teams capacity.",
        )

    # 3. Validate Module 3 team if teamId is supplied
    resolved_team_name = payload.teamName
    if payload.teamId:
        team_doc = await _validate_team_link(db, payload.teamId, student_user)
        if team_doc and team_doc.get("name"):
            resolved_team_name = team_doc["name"]
        dup_query = {"partnershipId": oid, "teamId": ObjectId(payload.teamId)}
    else:
        dup_query = {"partnershipId": oid, "applicantUserId": student_id}

    existing = await db.partnership_applications.find_one(dup_query)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Your team or account has already submitted an application for this partnership opportunity.",
        )

    # 4. Build and insert application document
    app_doc = new_application_document(
        partnership_id=opportunity_id,
        partnership_title=opportunity["title"],
        applicant_user_id=str(student_id),
        applicant_name=student_user.get("name", "Student"),
        applicant_email=student_user.get("email", ""),
        team_name=resolved_team_name,
        message=payload.message,
        team_id=payload.teamId,
        proposal_id=payload.proposalId,
    )

    try:
        result = await db.partnership_applications.insert_one(app_doc)
        app_doc["_id"] = result.inserted_id
    except pymongo.errors.DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Your team or account has already submitted an application for this partnership opportunity.",
        )

    await _notify_user(
        db,
        user_id=str(opportunity["industryUserId"]),
        title="New Partnership Application",
        message=f"Team '{resolved_team_name}' applied to '{opportunity['title']}'.",
        event_type="partnership_application",
        reference_id=opportunity_id,
    )

    logger.info(
        "Application submitted for '%s' by team '%s' (%s)",
        opportunity["title"],
        resolved_team_name,
        student_user.get("email"),
    )
    return _doc_to_application(app_doc)


async def get_opportunity_applications(opportunity_id: str, industry_user_id: str) -> ApplicationListResponse:
    """Get all applications for a specific opportunity. Only the owner industry user can view."""
    db = get_database()
    oid = _parse_object_id(opportunity_id, "Opportunity")
    uid = _parse_object_id(industry_user_id, "User")

    opportunity = await db.partnerships.find_one({"_id": oid})
    if not opportunity:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Opportunity not found.")

    if opportunity["industryUserId"] != uid:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to view applications for this opportunity.",
        )

    cursor = db.partnership_applications.find({"partnershipId": oid}).sort("createdAt", -1)
    items = await cursor.to_list(length=200)
    applications = [_doc_to_application(doc) for doc in items]

    return ApplicationListResponse(applications=applications, total=len(applications))


async def get_my_applications(student_user_id: str) -> ApplicationListResponse:
    """Get all applications submitted by the authenticated student."""
    db = get_database()
    uid = _parse_object_id(student_user_id, "User")

    cursor = db.partnership_applications.find({"applicantUserId": uid}).sort("createdAt", -1)
    items = await cursor.to_list(length=100)
    applications = [_doc_to_application(doc) for doc in items]

    return ApplicationListResponse(applications=applications, total=len(applications))


async def get_all_incoming_applications(industry_user_id: str) -> ApplicationListResponse:
    """Get all applications across ALL opportunities created by this industry user."""
    db = get_database()
    uid = _parse_object_id(industry_user_id, "User")

    opportunities = await db.partnerships.find({"industryUserId": uid}, {"_id": 1}).to_list(length=500)
    opp_ids = [opp["_id"] for opp in opportunities]

    if not opp_ids:
        return ApplicationListResponse(applications=[], total=0)

    cursor = db.partnership_applications.find({"partnershipId": {"$in": opp_ids}}).sort("createdAt", -1)
    items = await cursor.to_list(length=200)
    applications = [_doc_to_application(doc) for doc in items]

    return ApplicationListResponse(applications=applications, total=len(applications))


async def update_application_status(
    application_id: str, industry_user_id: str, payload: UpdateApplicationStatusRequest
) -> ApplicationResponse:
    """
    Accept or Reject an application with atomic capacity enforcement, CAS concurrency protection,
    and rollback compensation safety.
    """
    db = get_database()
    app_oid = _parse_object_id(application_id, "Application")
    uid = _parse_object_id(industry_user_id, "User")

    if payload.status not in (ApplicationStatus.ACCEPTED, ApplicationStatus.REJECTED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Application status can only be updated to 'Accepted' or 'Rejected'.",
        )

    application = await db.partnership_applications.find_one({"_id": app_oid})
    if not application:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")

    opportunity = await db.partnerships.find_one({"_id": application["partnershipId"]})
    if not opportunity:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Associated opportunity not found.")

    if opportunity["industryUserId"] != uid:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to review applications for this opportunity.",
        )

    current_status = application.get("status")
    target_status = payload.status.value
    now = datetime.now(timezone.utc)

    # Idempotent feedback update if status is unchanged
    if current_status == target_status:
        if payload.feedback is not None and payload.feedback != application.get("feedback"):
            await db.partnership_applications.update_one(
                {"_id": app_oid, "status": current_status},
                {"$set": {"feedback": payload.feedback, "updatedAt": now}},
            )
        updated_same = await db.partnership_applications.find_one({"_id": app_oid})
        return _doc_to_application(updated_same)

    # Attempt multi-document transaction if supported (MongoDB Replica Set / Atlas)
    session = None
    supports_tx = False
    client = getattr(db, "client", None)
    if client is not None and hasattr(client, "start_session"):
        try:
            session = await client.start_session()
            session.start_transaction()
            supports_tx = True
        except Exception:
            if session and hasattr(session, "end_session"):
                try:
                    await session.end_session()
                except Exception:
                    pass
            session = None
            supports_tx = False

    tx_kwargs = {"session": session} if supports_tx else {}

    try:
        if target_status == ApplicationStatus.ACCEPTED.value:
            if opportunity.get("status") != OpportunityStatus.ACTIVE.value:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot accept application. The opportunity is closed.",
                )

            opp_res = await db.partnerships.update_one(
                {
                    "_id": opportunity["_id"],
                    "status": OpportunityStatus.ACTIVE.value,
                    "$expr": {"$lt": ["$acceptedTeamsCount", "$maxTeams"]},
                },
                {
                    "$inc": {"acceptedTeamsCount": 1},
                    "$set": {"updatedAt": now},
                },
                **tx_kwargs,
            )

            if opp_res.matched_count == 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot accept application. The opportunity is either closed or has already reached its maximum accepted teams capacity.",
                )

            app_res = await db.partnership_applications.update_one(
                {
                    "_id": app_oid,
                    "status": current_status,
                },
                {
                    "$set": {
                        "status": ApplicationStatus.ACCEPTED.value,
                        "feedback": payload.feedback,
                        "updatedAt": now,
                    }
                },
                **tx_kwargs,
            )

            if app_res.matched_count == 0:
                if not supports_tx:
                    await db.partnerships.update_one(
                        {"_id": opportunity["_id"], "acceptedTeamsCount": {"$gt": 0}},
                        {"$inc": {"acceptedTeamsCount": -1}, "$set": {"updatedAt": now}},
                    )
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Application was modified concurrently. Please reload and try again.",
                )

        elif target_status == ApplicationStatus.REJECTED.value:
            app_res = await db.partnership_applications.update_one(
                {
                    "_id": app_oid,
                    "status": current_status,
                },
                {
                    "$set": {
                        "status": ApplicationStatus.REJECTED.value,
                        "feedback": payload.feedback,
                        "updatedAt": now,
                    }
                },
                **tx_kwargs,
            )

            if app_res.matched_count == 0:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Application was modified concurrently. Please reload and try again.",
                )

            if current_status == ApplicationStatus.ACCEPTED.value:
                await db.partnerships.update_one(
                    {"_id": opportunity["_id"], "acceptedTeamsCount": {"$gt": 0}},
                    {"$inc": {"acceptedTeamsCount": -1}, "$set": {"updatedAt": now}},
                    **tx_kwargs,
                )

        if supports_tx and session:
            await session.commit_transaction()

    except Exception as e:
        if supports_tx and session:
            try:
                await session.abort_transaction()
            except Exception:
                pass
        raise e
    finally:
        if session and hasattr(session, "end_session"):
            try:
                res = session.end_session()
                if hasattr(res, "__await__"):
                    await res
            except Exception:
                pass

    updated_app = await db.partnership_applications.find_one({"_id": app_oid})
    await _notify_user(
        db,
        user_id=str(application["applicantUserId"]),
        title=f"Partnership Application {target_status}",
        message=f"Your team's application for '{opportunity['title']}' was {target_status.lower()}.",
        event_type="partnership_decision",
        reference_id=str(opportunity["_id"]),
    )

    logger.info("Application %s updated to %s by industry partner %s", application_id, target_status, uid)
    return _doc_to_application(updated_app)
