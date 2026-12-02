"""
Admin Governance service (Module 6 - FR-6.3).
Provides platform-wide user directory management, organization oversight, and partnership moderation.
"""
import math
import re
from datetime import datetime, timezone
from typing import Optional, Dict, Any
from bson import ObjectId
from fastapi import HTTPException, status

from app.config.database import get_database
from app.models.partnership import OpportunityStatus
from app.schemas.profile_schema import user_to_profile
from app.schemas.admin_governance_schema import AdminUserListResponse, ModeratePartnershipRequest
from app.services.partnership_service import _doc_to_opportunity


async def list_all_users(
    *,
    role: Optional[str] = None,
    approval_status: Optional[str] = None,
    is_active_filter: Optional[bool] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
) -> AdminUserListResponse:
    db = get_database()
    and_conds = []

    if role and role != "all":
        and_conds.append({"role": role.lower()})
    if approval_status and approval_status != "all":
        and_conds.append({"approval_status": approval_status.lower()})
    if is_active_filter is not None:
        and_conds.append({"is_active": is_active_filter})
    if search and search.strip():
        esc = re.escape(search.strip())
        and_conds.append({
            "$or": [
                {"name": {"$regex": esc, "$options": "i"}},
                {"email": {"$regex": esc, "$options": "i"}},
                {"organization.name": {"$regex": esc, "$options": "i"}},
            ]
        })

    query: Dict[str, Any] = {"$and": and_conds} if and_conds else {}
    cursor = db.users.find(query)
    if hasattr(cursor, "to_list"):
        docs = await cursor.to_list(length=1000)
    else:
        docs = [d async for d in cursor]

    docs.sort(key=lambda u: str(u.get("created_at", "")), reverse=True)
    total = len(docs)
    total_pages = max(1, math.ceil(total / limit))
    start = (page - 1) * limit
    sliced = docs[start:start + limit]

    return AdminUserListResponse(
        users=[user_to_profile(u) for u in sliced],
        total=total,
        page=page,
        limit=limit,
        totalPages=total_pages,
    )


async def moderate_partnership(
    opportunity_id: str,
    payload: ModeratePartnershipRequest,
    admin_user: dict,
):
    """Allow administrators to suspend, restore, or close an industry partnership offer."""
    db = get_database()
    if not ObjectId.is_valid(opportunity_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid partnership ID.")

    oid = ObjectId(opportunity_id)
    existing = await db.partnerships.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Partnership opportunity not found.")

    action_map = {
        "suspend": OpportunityStatus.SUSPENDED.value,
        "restore": OpportunityStatus.ACTIVE.value,
        "close": OpportunityStatus.CLOSED.value,
    }
    new_status = action_map[payload.action]
    now = datetime.now(timezone.utc)

    await db.partnerships.update_one(
        {"_id": oid},
        {
            "$set": {
                "status": new_status,
                "moderationNote": payload.reason or f"Moderated ({payload.action}) by admin {admin_user.get('name', 'Admin')}",
                "updatedAt": now,
            }
        },
    )
    updated = await db.partnerships.find_one({"_id": oid})
    return _doc_to_opportunity(updated)
