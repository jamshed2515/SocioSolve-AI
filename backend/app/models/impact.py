"""
Innovation, IP, Startup Spin-off & Societal Impact tracking model (Module 6 - FR-6.5).
"""
from enum import Enum
from typing import Optional
from datetime import datetime, timezone
from bson import ObjectId


class ImpactRecordType(str, Enum):
    PATENT_IP = "patent_ip"
    STARTUP_INCUBATED = "startup_incubated"
    PILOT_DEPLOYED = "pilot_deployed"
    COMMUNITY_BENEFICIARY = "community_beneficiary"


def new_impact_record_document(
    *,
    title: str,
    record_type: ImpactRecordType | str,
    district: str = "Ranchi",
    category: str = "Environment & Water",
    beneficiaries_count: int = 0,
    filing_code: Optional[str] = None,
    organization_name: Optional[str] = None,
    challenge_id: Optional[str] = None,
    proposal_id: Optional[str] = None,
    team_id: Optional[str] = None,
    notes: Optional[str] = None,
    recorded_by_id: Optional[str] = None,
    recorded_by_name: Optional[str] = None,
    verified: bool = True,
) -> dict:
    """Build a societal impact / IP milestone document for MongoDB."""
    now = datetime.now(timezone.utc)
    rtype = record_type.value if isinstance(record_type, ImpactRecordType) else str(record_type)
    return {
        "title": title.strip(),
        "recordType": rtype,
        "district": district.strip() if district and district.strip() else "Ranchi",
        "category": category.strip() if category and category.strip() else "Other",
        "beneficiariesCount": max(0, int(beneficiaries_count or 0)),
        "filingCode": filing_code.strip() if filing_code and filing_code.strip() else None,
        "organizationName": organization_name.strip() if organization_name and organization_name.strip() else None,
        "challengeId": challenge_id if challenge_id and ObjectId.is_valid(challenge_id) else None,
        "proposalId": proposal_id if proposal_id and ObjectId.is_valid(proposal_id) else None,
        "teamId": team_id if team_id and ObjectId.is_valid(team_id) else None,
        "notes": notes.strip() if notes and notes.strip() else None,
        "recordedById": recorded_by_id,
        "recordedByName": recorded_by_name,
        "verified": bool(verified),
        "createdAt": now,
        "updatedAt": now,
    }
