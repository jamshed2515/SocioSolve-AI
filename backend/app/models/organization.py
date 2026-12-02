"""
Organization directory model for MongoDB (Module 6 - FR-6.1).
Represents verified & participating HEIs, Industry Partners, Startups, MSMEs, CSRs, NGOs, and Govt Departments.
"""
from enum import Enum
from typing import Optional, List
from datetime import datetime, timezone
from bson import ObjectId


class OrganizationType(str, Enum):
    HEI = "HEI"
    INDUSTRY = "INDUSTRY"
    STARTUP = "STARTUP"
    MSME = "MSME"
    CSR = "CSR"
    GOV_DEPT = "GOV_DEPT"
    NGO = "NGO"


def new_organization_document(
    *,
    name: str,
    org_type: OrganizationType | str,
    district: str = "Ranchi",
    address: Optional[str] = None,
    website: Optional[str] = None,
    description: Optional[str] = None,
    domains: Optional[List[str]] = None,
    capabilities: Optional[List[str]] = None,
    contact_email: Optional[str] = None,
    owner_user_id: Optional[str] = None,
    is_verified: bool = False,
    is_suspended: bool = False,
) -> dict:
    """Build a canonical organization profile document for MongoDB."""
    now = datetime.now(timezone.utc)
    type_val = org_type.value if isinstance(org_type, OrganizationType) else str(org_type).upper()
    return {
        "ownerUserId": ObjectId(owner_user_id) if owner_user_id and ObjectId.is_valid(owner_user_id) else None,
        "name": name.strip(),
        "orgType": type_val,
        "district": district.strip() if district and district.strip() else "Ranchi",
        "address": address.strip() if address and address.strip() else None,
        "website": website.strip() if website and website.strip() else None,
        "description": description.strip() if description and description.strip() else None,
        "domains": [d.strip() for d in (domains or []) if d and d.strip()],
        "capabilities": [c.strip() for c in (capabilities or []) if c and c.strip()],
        "contactEmail": contact_email.strip().lower() if contact_email and contact_email.strip() else None,
        "isVerified": bool(is_verified),
        "isSuspended": bool(is_suspended),
        "createdAt": now,
        "updatedAt": now,
    }
