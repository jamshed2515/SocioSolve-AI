"""
Organization Directory service (Module 6 - FR-6.1).
Handles university, industry, startup, MSME, CSR, NGO, and govt organization profiles.
"""
from typing import Optional
from datetime import datetime, timezone
from bson import ObjectId
from fastapi import HTTPException, status

from app.config.database import get_database
from app.models.organization import OrganizationType, new_organization_document
from app.models.user import UserRole, ApprovalStatus
from app.schemas.organization_schema import (
    OrganizationUpsertRequest,
    OrganizationUpdateRequest,
    OrganizationVerifyRequest,
    OrganizationResponse,
    OrganizationListResponse,
)


def _doc_to_org(doc: dict, active_offers_count: int = 0) -> OrganizationResponse:
    return OrganizationResponse(
        id=str(doc["_id"]),
        ownerUserId=str(doc["ownerUserId"]) if doc.get("ownerUserId") else None,
        name=doc["name"],
        orgType=OrganizationType(doc.get("orgType", OrganizationType.INDUSTRY.value)),
        district=doc.get("district", "Ranchi"),
        address=doc.get("address"),
        website=doc.get("website"),
        description=doc.get("description"),
        domains=doc.get("domains", []),
        capabilities=doc.get("capabilities", []),
        contactEmail=doc.get("contactEmail"),
        isVerified=bool(doc.get("isVerified", False)),
        isSuspended=bool(doc.get("isSuspended", False)),
        activeOffersCount=active_offers_count,
        createdAt=doc.get("createdAt") or datetime.now(timezone.utc),
        updatedAt=doc.get("updatedAt") or doc.get("createdAt") or datetime.now(timezone.utc),
    )


async def _sync_user_organizations(db) -> None:
    """
    Ensure University & Industry users who registered with an organization profile in Module 1
    also have an entry in the `organizations` collection (idempotent sync).
    """
    users_col = getattr(db, "users", None)
    orgs_col = getattr(db, "organizations", None)
    if users_col is None or orgs_col is None:
        return

    try:
        cursor = users_col.find({"role": {"$in": [UserRole.UNIVERSITY.value, UserRole.INDUSTRY.value]}})
        users = await cursor.to_list(length=200)
    except Exception:
        return

    for u in users:
        org_info = u.get("organization") or {}
        org_name = org_info.get("name")
        if not org_name or not str(org_name).strip():
            continue

        existing = await orgs_col.find_one({"ownerUserId": u["_id"]})
        if existing:
            continue

        default_type = (
            OrganizationType.HEI.value
            if u.get("role") == UserRole.UNIVERSITY.value
            else OrganizationType.INDUSTRY.value
        )
        raw_type = (org_info.get("type") or "").upper().strip()
        try:
            org_type = OrganizationType(raw_type).value if raw_type else default_type
        except ValueError:
            org_type = default_type

        doc = new_organization_document(
            name=org_name,
            org_type=org_type,
            district="Ranchi",
            address=org_info.get("address"),
            website=org_info.get("website"),
            description=org_info.get("description"),
            domains=u.get("interests") or [],
            capabilities=u.get("skills") or [],
            contact_email=u.get("email"),
            owner_user_id=str(u["_id"]),
            is_verified=(u.get("approval_status") == ApprovalStatus.APPROVED.value),
            is_suspended=(u.get("is_active") is False),
        )
        await orgs_col.insert_one(doc)


async def list_organizations(
    *,
    org_type: Optional[str] = None,
    district: Optional[str] = None,
    verified_only: bool = False,
    include_suspended: bool = False,
    search: Optional[str] = None,
) -> OrganizationListResponse:
    db = get_database()
    await _sync_user_organizations(db)

    query: dict = {}
    if org_type:
        query["orgType"] = org_type.upper()
    if district:
        query["district"] = {"$regex": district, "$options": "i"}
    if verified_only:
        query["isVerified"] = True
    if not include_suspended:
        query["isSuspended"] = {"$ne": True}
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
            {"district": {"$regex": search, "$options": "i"}},
        ]

    cursor = db.organizations.find(query).sort("createdAt", -1)
    docs = await cursor.to_list(length=200)

    # Map active partnership offer counts by ownerUserId
    offers_count_map = {}
    partnerships_col = getattr(db, "partnerships", None)
    if partnerships_col is not None:
        try:
            active_offers = await partnerships_col.find({"status": "Active"}).to_list(length=500)
            for offer in active_offers:
                owner_key = str(offer.get("industryUserId", ""))
                offers_count_map[owner_key] = offers_count_map.get(owner_key, 0) + 1
        except Exception:
            pass

    organizations = [
        _doc_to_org(d, active_offers_count=offers_count_map.get(str(d.get("ownerUserId") or ""), 0))
        for d in docs
    ]
    return OrganizationListResponse(organizations=organizations, total=len(organizations))


async def get_my_organization(current_user: dict) -> Optional[OrganizationResponse]:
    db = get_database()
    await _sync_user_organizations(db)
    doc = await db.organizations.find_one({"ownerUserId": current_user["_id"]})
    if not doc:
        return None
    return _doc_to_org(doc)


async def upsert_my_organization(current_user: dict, payload: OrganizationUpsertRequest) -> OrganizationResponse:
    """Create or update the authenticated institutional user's organization directory profile."""
    db = get_database()
    existing = await db.organizations.find_one({"ownerUserId": current_user["_id"]})
    now = datetime.now(timezone.utc)

    if existing:
        updates = {
            "name": payload.name.strip(),
            "orgType": payload.orgType.value,
            "district": payload.district.strip(),
            "address": payload.address.strip() if payload.address else None,
            "website": payload.website.strip() if payload.website else None,
            "description": payload.description.strip() if payload.description else None,
            "domains": [d.strip() for d in payload.domains if d and d.strip()],
            "capabilities": [c.strip() for c in payload.capabilities if c and c.strip()],
            "contactEmail": (payload.contactEmail or current_user.get("email") or "").lower().strip() or None,
            "updatedAt": now,
        }
        await db.organizations.update_one({"_id": existing["_id"]}, {"$set": updates})
        updated = await db.organizations.find_one({"_id": existing["_id"]})
        return _doc_to_org(updated)

    is_admin = current_user.get("role") == UserRole.ADMIN.value
    is_approved_org = current_user.get("approval_status") == ApprovalStatus.APPROVED.value
    doc = new_organization_document(
        name=payload.name,
        org_type=payload.orgType,
        district=payload.district,
        address=payload.address,
        website=payload.website,
        description=payload.description,
        domains=payload.domains,
        capabilities=payload.capabilities,
        contact_email=payload.contactEmail or current_user.get("email"),
        owner_user_id=str(current_user["_id"]),
        is_verified=is_admin or is_approved_org,
        is_suspended=False,
    )
    res = await db.organizations.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _doc_to_org(doc)


async def create_organization_admin(current_user: dict, payload: OrganizationUpsertRequest) -> OrganizationResponse:
    """Admin or authenticated institutional user registers an organization entry."""
    db = get_database()
    is_admin = current_user.get("role") == UserRole.ADMIN.value
    is_approved_partner = (
        current_user.get("role") in {UserRole.UNIVERSITY.value, UserRole.INDUSTRY.value}
        and current_user.get("approval_status") == ApprovalStatus.APPROVED.value
    )
    doc = new_organization_document(
        name=payload.name,
        org_type=payload.orgType,
        district=payload.district,
        address=payload.address,
        website=payload.website,
        description=payload.description,
        domains=payload.domains,
        capabilities=payload.capabilities,
        contact_email=payload.contactEmail or current_user.get("email"),
        owner_user_id=None if is_admin else str(current_user["_id"]),
        is_verified=is_admin or is_approved_partner,
        is_suspended=False,
    )
    res = await db.organizations.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _doc_to_org(doc)


async def get_organization_by_id(org_id: str, include_suspended: bool = False) -> OrganizationResponse:
    """Retrieve full organization profile details by ID."""
    db = get_database()
    await _sync_user_organizations(db)
    if not ObjectId.is_valid(org_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid organization ID.")

    doc = await db.organizations.find_one({"_id": ObjectId(org_id)})
    if not doc or (doc.get("isSuspended") and not include_suspended):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found.")

    active_offers_count = 0
    partnerships_col = getattr(db, "partnerships", None)
    if partnerships_col is not None and doc.get("ownerUserId"):
        try:
            active_offers = await partnerships_col.find(
                {"industryUserId": doc["ownerUserId"], "status": "Active"}
            ).to_list(length=200)
            active_offers_count = len(active_offers)
        except Exception:
            pass
    return _doc_to_org(doc, active_offers_count=active_offers_count)


async def update_organization(
    org_id: str,
    payload: OrganizationUpdateRequest,
    current_user: dict,
) -> OrganizationResponse:
    """Update organization profile fields (Owner or Admin only)."""
    db = get_database()
    if not ObjectId.is_valid(org_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid organization ID.")

    oid = ObjectId(org_id)
    existing = await db.organizations.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found.")

    is_admin = current_user.get("role") == UserRole.ADMIN.value
    is_owner = existing.get("ownerUserId") is not None and str(existing["ownerUserId"]) == str(current_user["_id"])
    if not (is_admin or is_owner):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the organization owner or an administrator can update this organization.",
        )

    updates: dict = {"updatedAt": datetime.now(timezone.utc)}
    if payload.name is not None:
        updates["name"] = payload.name.strip()
    if payload.orgType is not None:
        updates["orgType"] = payload.orgType.value
    if payload.district is not None:
        updates["district"] = payload.district.strip()
    if payload.address is not None:
        updates["address"] = payload.address.strip() or None
    if payload.website is not None:
        updates["website"] = payload.website.strip() or None
    if payload.description is not None:
        updates["description"] = payload.description.strip() or None
    if payload.domains is not None:
        updates["domains"] = [d.strip() for d in payload.domains if d and d.strip()]
    if payload.capabilities is not None:
        updates["capabilities"] = [c.strip() for c in payload.capabilities if c and c.strip()]
    if payload.contactEmail is not None:
        updates["contactEmail"] = payload.contactEmail.strip().lower() or None

    await db.organizations.update_one({"_id": oid}, {"$set": updates})
    updated = await db.organizations.find_one({"_id": oid})
    return _doc_to_org(updated)


async def verify_organization(org_id: str, payload: OrganizationVerifyRequest) -> OrganizationResponse:
    """Admin verifies or suspends an organization profile."""
    db = get_database()
    if not ObjectId.is_valid(org_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid organization ID.")

    oid = ObjectId(org_id)
    existing = await db.organizations.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found.")

    updates = {
        "isVerified": payload.isVerified,
        "updatedAt": datetime.now(timezone.utc),
    }
    if payload.isSuspended is not None:
        updates["isSuspended"] = payload.isSuspended

    await db.organizations.update_one({"_id": oid}, {"$set": updates})
    updated = await db.organizations.find_one({"_id": oid})
    return _doc_to_org(updated)
