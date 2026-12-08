"""
Comprehensive end-to-end automated test suite for Module 6:
Industry Partnerships, Organization Directory, Analytics & Impact Tracking, and Admin Governance.
Exercises real FastAPI routers, auth middleware / RBAC guards, atomic capacity CAS logic,
Module 1-4 cross-collection integration, and CSV report export.
"""
import copy
import re
from datetime import datetime, timezone
from bson import ObjectId
import pytest
from fastapi.testclient import TestClient

from app.config import database
from app.main import app
from tests.conftest import TOKENS, auth, make_claims


class InMemoryCursor:
    def __init__(self, docs):
        self._docs = list(docs)

    def sort(self, key_or_list, direction=-1):
        if isinstance(key_or_list, list):
            for k, d in reversed(key_or_list):
                self._docs.sort(key=lambda x: str(x.get(k, "")), reverse=(d == -1))
        else:
            self._docs.sort(key=lambda x: str(x.get(key_or_list, "")), reverse=(direction == -1))
        return self

    def limit(self, n):
        self._docs = self._docs[:n]
        return self

    async def to_list(self, length=1000):
        return [copy.deepcopy(d) for d in self._docs[:length]]

    def __aiter__(self):
        self._it = iter(self._docs)
        return self

    async def __anext__(self):
        try:
            return copy.deepcopy(next(self._it))
        except StopIteration:
            raise StopAsyncIteration


class InMemoryCollection:
    def __init__(self):
        self.docs = []

    def _matches(self, doc, query):
        if not query:
            return True
        for k, v in query.items():
            if k == "$and":
                if not all(self._matches(doc, cond) for cond in v):
                    return False
            elif k == "$or":
                if not any(self._matches(doc, cond) for cond in v):
                    return False
            elif k == "$expr":
                # Supports {"$lt": ["$acceptedTeamsCount", "$maxTeams"]}
                if "$lt" in v:
                    left_f, right_f = v["$lt"]
                    l_val = doc.get(left_f.lstrip("$"), 0)
                    r_val = doc.get(right_f.lstrip("$"), 0)
                    if not (l_val < r_val):
                        return False
            else:
                # Support nested dot paths like organization.name or members.user_id
                if "." in k:
                    parts = k.split(".")
                    cur = doc
                    for part in parts:
                        if isinstance(cur, dict):
                            cur = cur.get(part)
                        elif isinstance(cur, list):
                            cur = [item.get(part) for item in cur if isinstance(item, dict)]
                        else:
                            cur = None
                    val = cur
                else:
                    val = doc.get(k)

                if isinstance(v, dict):
                    if "$in" in v:
                        if isinstance(val, list):
                            if not any(x in v["$in"] for x in val):
                                return False
                        elif val not in v["$in"]:
                            return False
                    elif "$ne" in v:
                        if val == v["$ne"]:
                            return False
                    elif "$gt" in v:
                        if not ((val or 0) > v["$gt"]):
                            return False
                    elif "$regex" in v:
                        flags = re.IGNORECASE if "i" in v.get("$options", "") else 0
                        if not re.search(v["$regex"], str(val or ""), flags):
                            return False
                else:
                    if val != v:
                        return False
        return True

    async def count_documents(self, query):
        return sum(1 for d in self.docs if self._matches(d, query))

    def find(self, query=None, projection=None):
        matched = [copy.deepcopy(d) for d in self.docs if self._matches(d, query or {})]
        return InMemoryCursor(matched)

    async def find_one(self, query):
        for d in self.docs:
            if self._matches(d, query):
                return copy.deepcopy(d)
        return None

    async def insert_one(self, doc):
        d = copy.deepcopy(doc)
        d.setdefault("_id", ObjectId())
        self.docs.append(d)

        class Res:
            inserted_id = d["_id"]
        return Res()

    async def update_one(self, query, update):
        matched = 0
        for d in self.docs:
            if self._matches(d, query):
                matched = 1
                for k, v in update.get("$set", {}).items():
                    d[k] = v
                for k, v in update.get("$inc", {}).items():
                    d[k] = (d.get(k, 0) or 0) + v
                for k in update.get("$unset", {}):
                    d.pop(k, None)
                break

        class Res:
            matched_count = matched
        return Res()


class FullFakeDB:
    def __init__(self):
        self.users = InMemoryCollection()
        self.partnerships = InMemoryCollection()
        self.partnership_applications = InMemoryCollection()
        self.organizations = InMemoryCollection()
        self.impact_records = InMemoryCollection()
        self.challenges = InMemoryCollection()
        self.teams = InMemoryCollection()
        self.proposals = InMemoryCollection()
        self.proposal_reviews = InMemoryCollection()
        self.notifications = InMemoryCollection()


@pytest.fixture
def m6_env(db, monkeypatch):
    """Replace test DB with full multi-collection InMemoryDB and seed users across roles."""
    full_db = FullFakeDB()
    monkeypatch.setattr(database, "db", full_db)

    now = datetime.now(timezone.utc)
    admin_id = ObjectId()
    ind_approved_id = ObjectId()
    ind_pending_id = ObjectId()
    uni_id = ObjectId()
    student_id = ObjectId()
    student2_id = ObjectId()

    seed_users = [
        {
            "_id": admin_id,
            "firebase_uid": "uid_admin",
            "name": "Platform Admin",
            "email": "admin@sociosolve.in",
            "role": "admin",
            "is_active": True,
            "is_verified": True,
            "approval_status": "approved",
            "created_at": now,
        },
        {
            "_id": ind_approved_id,
            "firebase_uid": "uid_ind_ok",
            "name": "Tata CSR Lead",
            "email": "csr@tatasteel.in",
            "role": "industry",
            "is_active": True,
            "is_verified": True,
            "approval_status": "approved",
            "organization": {
                "name": "Tata Steel Foundation",
                "type": "CSR",
                "website": "https://tatasteelfoundation.org",
                "description": "Jharkhand grassroot industrial CSR & innovation partner.",
            },
            "interests": ["Environment & Water", "Agriculture"],
            "skills": ["Hardware Prototyping", "Seed Funding"],
            "created_at": now,
        },
        {
            "_id": ind_pending_id,
            "firebase_uid": "uid_ind_pending",
            "name": "Unverified Startup",
            "email": "pending@startup.in",
            "role": "industry",
            "is_active": True,
            "is_verified": True,
            "approval_status": "pending",
            "organization": {"name": "Pending Labs"},
            "created_at": now,
        },
        {
            "_id": uni_id,
            "firebase_uid": "uid_uni",
            "name": "BIT Mesra Dean",
            "email": "iic@bitmesra.ac.in",
            "role": "university",
            "is_active": True,
            "is_verified": True,
            "approval_status": "approved",
            "organization": {"name": "BIT Mesra IIC", "type": "HEI"},
            "created_at": now,
        },
        {
            "_id": student_id,
            "firebase_uid": "uid_stu1",
            "name": "Satyam Kumar",
            "email": "satyam@lpu.in",
            "role": "student",
            "is_active": True,
            "is_verified": True,
            "approval_status": "approved",
            "created_at": now,
        },
        {
            "_id": student2_id,
            "firebase_uid": "uid_stu2",
            "name": "Himanshu Antal",
            "email": "himanshu@lpu.in",
            "role": "student",
            "is_active": True,
            "is_verified": True,
            "approval_status": "approved",
            "created_at": now,
        },
    ]
    full_db.users.docs.extend(seed_users)

    # Seed Module 2 Challenges
    ch1_id = ObjectId()
    ch2_id = ObjectId()
    full_db.challenges.docs.extend([
        {
            "_id": ch1_id,
            "title": "Clean Drinking Water Sensors in Ranchi",
            "category": "Environment & Water",
            "location": "Ranchi, Jharkhand",
            "district": "Ranchi",
            "status": "resolved",
            "isPublished": True,
            "upvotes": [student_id, student2_id],
            "createdAt": now,
        },
        {
            "_id": ch2_id,
            "title": "Coal Belt Air Quality Telemetry",
            "category": "Environment & Water",
            "location": "Dhanbad, Jharkhand",
            "district": "Dhanbad",
            "status": "published",
            "isPublished": True,
            "upvotes": [student_id],
            "createdAt": now,
        },
    ])

    # Seed Module 3 Team for student1
    team_id = ObjectId()
    full_db.teams.docs.append({
        "_id": team_id,
        "name": "JalSetu Innovators",
        "description": "IoT clean water hardware squad",
        "challenge_id": ch1_id,
        "leader_id": student_id,
        "members": [{"user_id": student_id, "role": "Team Leader"}],
        "status": "active",
        "created_at": now,
    })

    # Seed Module 4 Accepted Proposal
    prop_id = ObjectId()
    full_db.proposals.docs.append({
        "_id": prop_id,
        "title": "LoRaWAN Water Quality Mesh",
        "challengeId": str(ch1_id),
        "challengeCategory": "Environment & Water",
        "authorId": str(student_id),
        "status": "accepted",
        "reviewSummary": {"reviewCount": 1, "totalScore": 92.0, "maxTotalScore": 100.0},
        "createdAt": now,
    })

    # Register auth tokens
    TOKENS["tok_admin"] = make_claims("uid_admin", "admin@sociosolve.in")
    TOKENS["tok_ind_ok"] = make_claims("uid_ind_ok", "csr@tatasteel.in")
    TOKENS["tok_ind_pending"] = make_claims("uid_ind_pending", "pending@startup.in")
    TOKENS["tok_uni"] = make_claims("uid_uni", "iic@bitmesra.ac.in")
    TOKENS["tok_stu1"] = make_claims("uid_stu1", "satyam@lpu.in")
    TOKENS["tok_stu2"] = make_claims("uid_stu2", "himanshu@lpu.in")

    return {
        "db": full_db,
        "client": TestClient(app),
        "admin_id": str(admin_id),
        "ind_ok_id": str(ind_approved_id),
        "team_id": str(team_id),
        "prop_id": str(prop_id),
    }


def test_industry_partnerships_end_to_end_and_capacity_cas(m6_env):
    client = m6_env["client"]
    team_id = m6_env["team_id"]
    prop_id = m6_env["prop_id"]

    # 1. Pending industry account MUST be blocked (BR-10)
    res_pend = client.post(
        "/api/partnerships",
        headers=auth("tok_ind_pending"),
        json={
            "title": "Blocked Unverified Offer",
            "description": "Pending industry user should not be able to publish offers.",
            "type": "Mentorship",
            "targetCategories": ["Healthcare"],
            "resourcesOffered": ["1-on-1 Mentoring"],
            "maxTeams": 2,
        },
    )
    assert res_pend.status_code == 403

    # 2. Approved industry partner creates a Seed Funding offer with maxTeams=1
    res_create = client.post(
        "/api/partnerships",
        headers=auth("tok_ind_ok"),
        json={
            "title": "Jharkhand Clean Water Seed Grant",
            "description": "Funding and hardware mentorship for IoT water filtration pilots across Jharkhand.",
            "type": "Seed Funding",
            "targetCategories": ["Environment & Water"],
            "resourcesOffered": ["₹1,00,000 Prototype Grant", "Sensor Calibration Lab"],
            "grantAmount": 100000,
            "district": "Ranchi",
            "maxTeams": 1,
        },
    )
    assert res_create.status_code == 201, res_create.text
    opp = res_create.json()
    opp_id = opp["id"]
    assert opp["grantAmount"] == 100000.0
    assert opp["status"] == "Active"

    # 3. Non-member student cannot apply using another student's teamId (Module 3 link validation)
    res_bad_team = client.post(
        f"/api/partnerships/{opp_id}/apply",
        headers=auth("tok_stu2"),
        json={
            "teamName": "JalSetu Innovators",
            "teamId": team_id,
            "message": "Attempting to hijack team application without membership.",
        },
    )
    assert res_bad_team.status_code == 403

    # 4. Student 1 applies with valid Module 3 teamId + Module 4 proposalId
    res_app1 = client.post(
        f"/api/partnerships/{opp_id}/apply",
        headers=auth("tok_stu1"),
        json={
            "teamName": "JalSetu Innovators",
            "teamId": team_id,
            "proposalId": prop_id,
            "message": "Our team built a LoRaWAN water quality mesh ready for Khunti field deployment.",
        },
    )
    assert res_app1.status_code == 201, res_app1.text
    app1_id = res_app1.json()["id"]

    # 5. Duplicate team application blocked with 409
    res_dup = client.post(
        f"/api/partnerships/{opp_id}/apply",
        headers=auth("tok_stu1"),
        json={
            "teamName": "JalSetu Innovators",
            "teamId": team_id,
            "message": "Duplicate application attempt for the exact same team.",
        },
    )
    assert res_dup.status_code == 409

    # 6. Student 2 applies independently (manual teamName fallback)
    res_app2 = client.post(
        f"/api/partnerships/{opp_id}/apply",
        headers=auth("tok_stu2"),
        json={
            "teamName": "Dhanbad AirTech",
            "message": "We are designing low-cost PM2.5 and water turbidity sensors.",
        },
    )
    assert res_app2.status_code == 201
    app2_id = res_app2.json()["id"]

    # 7. Industry partner accepts App 1 -> succeeds, acceptedTeamsCount becomes 1
    res_acc1 = client.patch(
        f"/api/partnerships/applications/{app1_id}/status",
        headers=auth("tok_ind_ok"),
        json={"status": "Accepted", "feedback": "Strong prototype fit for Ranchi pilot."},
    )
    assert res_acc1.status_code == 200
    assert res_acc1.json()["status"] == "Accepted"

    # 8. Industry partner tries to accept App 2 -> fails cleanly because maxTeams=1 is reached
    res_acc2 = client.patch(
        f"/api/partnerships/applications/{app2_id}/status",
        headers=auth("tok_ind_ok"),
        json={"status": "Accepted"},
    )
    assert res_acc2.status_code == 400

    # 8b. Industry partner updates offer details; lowering maxTeams below accepted (1 -> 0 invalid, or bump to 2 valid)
    res_upd_opp = client.put(
        f"/api/partnerships/{opp_id}",
        headers=auth("tok_ind_ok"),
        json={"title": "Jharkhand Clean Water Seed Grant (Phase II)", "maxTeams": 2, "grantAmount": 150000},
    )
    assert res_upd_opp.status_code == 200
    assert res_upd_opp.json()["title"] == "Jharkhand Clean Water Seed Grant (Phase II)"
    assert res_upd_opp.json()["grantAmount"] == 150000.0

    # Student cannot update opportunity (403)
    res_upd_forbidden = client.put(
        f"/api/partnerships/{opp_id}",
        headers=auth("tok_stu1"),
        json={"title": "Hijacked Title"},
    )
    assert res_upd_forbidden.status_code == 403

    # 9. Student 1 sees accepted application in /my/applications
    res_my_apps = client.get("/api/partnerships/my/applications", headers=auth("tok_stu1"))
    assert res_my_apps.status_code == 200
    assert res_my_apps.json()["applications"][0]["status"] == "Accepted"


def test_admin_suspension_hides_offers_tc14_and_governance(m6_env):
    client = m6_env["client"]
    ind_ok_id = m6_env["ind_ok_id"]

    # Create active offer
    res_create = client.post(
        "/api/partnerships",
        headers=auth("tok_ind_ok"),
        json={
            "title": "Corporate IoT Dataset Access",
            "description": "Open historical municipal water sensor telemetry datasets for teams.",
            "type": "Dataset",
            "targetCategories": ["Environment & Water"],
            "resourcesOffered": ["10GB Sensor Dataset"],
            "maxTeams": 5,
        },
    )
    assert res_create.status_code == 201
    opp_id = res_create.json()["id"]

    # Visible to students initially
    res_list1 = client.get("/api/partnerships", headers=auth("tok_stu1"))
    assert res_list1.status_code == 200
    assert any(o["id"] == opp_id for o in res_list1.json()["opportunities"])

    # TC-14 Part A: Admin suspends the offer directly -> hidden from students, visible to admin if includeSuspended=true
    res_mod = client.patch(
        f"/api/admin/partnerships/{opp_id}/moderate",
        headers=auth("tok_admin"),
        json={"action": "suspend", "reason": "Policy verification"},
    )
    assert res_mod.status_code == 200
    assert res_mod.json()["status"] == "Suspended"

    res_list2 = client.get("/api/partnerships", headers=auth("tok_stu1"))
    assert not any(o["id"] == opp_id for o in res_list2.json()["opportunities"])

    # Restore offer, then test suspending the partner account itself
    client.patch(
        f"/api/admin/partnerships/{opp_id}/moderate",
        headers=auth("tok_admin"),
        json={"action": "restore"},
    )
    res_list3 = client.get("/api/partnerships", headers=auth("tok_stu1"))
    assert any(o["id"] == opp_id for o in res_list3.json()["opportunities"])

    # TC-14 Part B: Admin deactivates the partner user -> offers hidden automatically
    res_deact = client.put(
        f"/api/admin/users/{ind_ok_id}/active?active=false",
        headers=auth("tok_admin"),
    )
    assert res_deact.status_code == 200

    res_list4 = client.get("/api/partnerships", headers=auth("tok_stu1"))
    assert not any(o["id"] == opp_id for o in res_list4.json()["opportunities"])

    # Admin users directory filtering
    res_users = client.get("/api/admin/users?role=industry", headers=auth("tok_admin"))
    assert res_users.status_code == 200
    assert res_users.json()["total"] == 2


def test_organization_directory_and_analytics_with_csv_export(m6_env):
    client = m6_env["client"]

    # 1. Organization Directory auto-includes synced institutional users + allows upsert
    res_orgs = client.get("/api/organizations", headers=auth("tok_stu1"))
    assert res_orgs.status_code == 200
    org_names = [o["name"] for o in res_orgs.json()["organizations"]]
    assert "Tata Steel Foundation" in org_names
    assert "BIT Mesra IIC" in org_names

    # University updates its organization profile
    res_upsert = client.put(
        "/api/organizations/me",
        headers=auth("tok_uni"),
        json={
            "name": "BIT Mesra IIC",
            "orgType": "HEI",
            "district": "Ranchi",
            "domains": ["Environment & Water", "Renewable Energy"],
            "capabilities": ["IoT Makerspace", "Patent Cell"],
        },
    )
    assert res_upsert.status_code == 200
    assert "Patent Cell" in res_upsert.json()["capabilities"]

    # Admin verifies/creates an NGO organization
    res_admin_org = client.post(
        "/api/organizations",
        headers=auth("tok_admin"),
        json={
            "name": "Jharkhand Gramin Jal Trust",
            "orgType": "NGO",
            "district": "Khunti",
            "domains": ["Environment & Water"],
        },
    )
    assert res_admin_org.status_code == 201
    new_org_id = res_admin_org.json()["id"]

    # Get organization details by ID & update organization by ID
    res_org_det = client.get(f"/api/organizations/{new_org_id}", headers=auth("tok_stu1"))
    assert res_org_det.status_code == 200
    assert res_org_det.json()["name"] == "Jharkhand Gramin Jal Trust"

    res_org_upd = client.put(
        f"/api/organizations/{new_org_id}",
        headers=auth("tok_admin"),
        json={"website": "https://jharkhandjaltrust.org", "capabilities": ["Watershed Field Testing"]},
    )
    assert res_org_upd.status_code == 200
    assert res_org_upd.json()["website"] == "https://jharkhandjaltrust.org"

    # Non-owner student cannot update organization (403)
    res_org_upd_forb = client.put(
        f"/api/organizations/{new_org_id}",
        headers=auth("tok_stu1"),
        json={"name": "Unauthorized Change"},
    )
    assert res_org_upd_forb.status_code == 403

    res_ver = client.patch(
        f"/api/organizations/{new_org_id}/verify",
        headers=auth("tok_admin"),
        json={"isVerified": True, "isSuspended": False},
    )
    assert res_ver.status_code == 200
    assert res_ver.json()["isVerified"] is True

    # Filter organizations by type & verifiedOnly
    res_orgs_filtered = client.get("/api/organizations?orgType=NGO&verifiedOnly=true", headers=auth("tok_stu1"))
    assert res_orgs_filtered.status_code == 200
    assert any(o["id"] == new_org_id for o in res_orgs_filtered.json()["organizations"])

    # 2. Analytics & Impact Tracking RBAC: student must receive 403
    assert client.get("/api/analytics/overview", headers=auth("tok_stu1")).status_code == 403

    # Log an IP/Patent & Pilot record
    res_imp = client.post(
        "/api/analytics/impact-records",
        headers=auth("tok_uni"),
        json={
            "title": "Low-Cost Arsenic Filter Patent",
            "recordType": "patent_ip",
            "district": "Ranchi",
            "category": "Environment & Water",
            "beneficiariesCount": 1200,
            "filingCode": "IN-2026-99104",
            "organizationName": "BIT Mesra IIC",
        },
    )
    assert res_imp.status_code == 201
    imp_id = res_imp.json()["id"]

    # Fetch single impact record & verify via admin
    res_imp_det = client.get(f"/api/analytics/impact-records/{imp_id}", headers=auth("tok_uni"))
    assert res_imp_det.status_code == 200
    assert res_imp_det.json()["filingCode"] == "IN-2026-99104"

    res_imp_ver = client.patch(f"/api/analytics/impact-records/{imp_id}/verify?verified=true", headers=auth("tok_admin"))
    assert res_imp_ver.status_code == 200
    assert res_imp_ver.json()["verified"] is True

    # TC-13: Filtered analytics query matches district dataset cleanly (no synthetic multipliers)
    res_ov_all = client.get("/api/analytics/overview", headers=auth("tok_admin"))
    assert res_ov_all.status_code == 200
    ov_all = res_ov_all.json()
    assert ov_all["kpis"]["totalChallenges"] == 2
    assert ov_all["kpis"]["resolvedChallenges"] == 1
    assert ov_all["impactSummary"]["patentsFiled"] == 1
    assert ov_all["impactSummary"]["estimatedBeneficiaries"] == 1200

    res_ov_ranchi = client.get("/api/analytics/overview?district=Ranchi", headers=auth("tok_admin"))
    assert res_ov_ranchi.status_code == 200
    ov_ranchi = res_ov_ranchi.json()
    assert ov_ranchi["kpis"]["totalChallenges"] == 1
    assert ov_ranchi["challengesByDistrict"][0]["label"] == "Ranchi"

    # CSV and PDF Report Export (FR-6.6)
    res_csv = client.get("/api/analytics/export?district=Ranchi", headers=auth("tok_admin"))
    assert res_csv.status_code == 200
    assert "text/csv" in res_csv.headers.get("content-type", "")
    assert "JanSetu (SocioSolve-AI)" in res_csv.text
    assert "Ranchi" in res_csv.text

    res_pdf = client.get("/api/analytics/export?format=pdf&district=Ranchi", headers=auth("tok_admin"))
    assert res_pdf.status_code == 200
    assert "application/pdf" in res_pdf.headers.get("content-type", "")
    assert res_pdf.content.startswith(b"%PDF-1.4")
    assert b"%%EOF" in res_pdf.content

    res_pdf_direct = client.get("/api/analytics/export/pdf", headers=auth("tok_admin"))
    assert res_pdf_direct.status_code == 200
    assert res_pdf_direct.content.startswith(b"%PDF-1.4")

    # Enriched Admin dashboard endpoint
    res_adm_dash = client.get("/api/dashboard/admin", headers=auth("tok_admin"))
    assert res_adm_dash.status_code == 200
    assert res_adm_dash.json()["stats"]["totalUsers"] == 6
    assert res_adm_dash.json()["stats"]["totalChallenges"] == 2


def test_security_rbac_date_filters_and_rejections(m6_env):
    client = m6_env["client"]
    full_db = m6_env["db"]
    now = datetime.now(timezone.utc)

    # Seed a second approved industry user to verify strict opportunity ownership isolation
    ind2_id = ObjectId()
    full_db.users.docs.append({
        "_id": ind2_id,
        "firebase_uid": "uid_ind_other",
        "name": "Other Corp Partner",
        "email": "partner@othercorp.in",
        "role": "industry",
        "is_active": True,
        "is_verified": True,
        "approval_status": "approved",
        "organization": {"name": "Other Corp CSR", "type": "INDUSTRY"},
        "created_at": now,
    })
    TOKENS["tok_ind_other"] = make_claims("uid_ind_other", "partner@othercorp.in")

    # Seed an older healthcare challenge to verify sector & date-range analytics filtering
    full_db.challenges.docs.append({
        "_id": ObjectId(),
        "title": "Archived 2025 Rural Clinic Solar Backup",
        "category": "Healthcare",
        "location": "Deoghar, Jharkhand",
        "district": "Deoghar",
        "status": "published",
        "isPublished": True,
        "createdAt": datetime(2025, 1, 15, tzinfo=timezone.utc),
    })

    # 1. Missing or invalid JWT rejected across Module 6 routes (401)
    for ep in [
        "/api/organizations",
        "/api/partnerships",
        "/api/analytics/overview",
        "/api/admin/users",
    ]:
        assert client.get(ep).status_code == 401
        assert client.get(ep, headers={"Authorization": "Bearer garbage-jwt-token"}).status_code == 401

    # 2. Student strictly blocked (403) from admin & restricted endpoints
    target_user_id = m6_env["ind_ok_id"]
    assert client.get("/api/admin/users", headers=auth("tok_stu1")).status_code == 403
    assert client.put(
        f"/api/admin/users/{target_user_id}/approval",
        headers=auth("tok_stu1"),
        json={"approve": True},
    ).status_code == 403
    assert client.put(
        f"/api/admin/users/{target_user_id}/active?active=false",
        headers=auth("tok_stu1"),
    ).status_code == 403
    assert client.get("/api/analytics/export", headers=auth("tok_stu1")).status_code == 403
    assert client.get("/api/analytics/export/pdf", headers=auth("tok_stu1")).status_code == 403
    assert client.post(
        "/api/analytics/impact-records",
        headers=auth("tok_stu1"),
        json={"title": "Unauthorized IP", "recordType": "patent_ip", "district": "Ranchi"},
    ).status_code == 403
    assert client.get("/api/organizations/me", headers=auth("tok_stu1")).status_code == 403
    assert client.post(
        "/api/partnerships",
        headers=auth("tok_stu1"),
        json={
            "title": "Unauthorized Student Offer",
            "description": "Students cannot create corporate sponsorship offers.",
            "type": "Mentorship",
            "targetCategories": ["Education"],
            "resourcesOffered": ["Hours"],
            "maxTeams": 2,
        },
    ).status_code == 403

    # 3. Industry Partner 1 creates offer -> Industry Partner 2 cannot mutate or review it (403)
    res_opp = client.post(
        "/api/partnerships",
        headers=auth("tok_ind_ok"),
        json={
            "title": "Deoghar Health Telemetry Grant",
            "description": "Supporting rural clinic telemetry hardware and embedded engineers.",
            "type": "Funding",
            "targetCategories": ["Healthcare"],
            "resourcesOffered": ["Cloud Credits", "Lab Access"],
            "grantAmount": 75000,
            "district": "Deoghar",
            "maxTeams": 2,
        },
    )
    assert res_opp.status_code == 201
    opp_id = res_opp.json()["id"]

    # Student 1 applies, Student 2 cannot moderate, Industry Partner 2 cannot modify or read owner applications
    res_app = client.post(
        f"/api/partnerships/{opp_id}/apply",
        headers=auth("tok_stu1"),
        json={
            "teamName": "MedBridge Innovators",
            "message": "Deploying offline-first vitals aggregation across Deoghar PHCs.",
        },
    )
    assert res_app.status_code == 201
    app_id = res_app.json()["id"]

    assert client.put(
        f"/api/partnerships/{opp_id}",
        headers=auth("tok_ind_other"),
        json={"title": "Unauthorized Cross-Industry Edit"},
    ).status_code == 403
    assert client.patch(
        f"/api/partnerships/{opp_id}/status",
        headers=auth("tok_ind_other"),
        json={"status": "Closed"},
    ).status_code == 403
    assert client.get(
        f"/api/partnerships/{opp_id}/applications",
        headers=auth("tok_ind_other"),
    ).status_code == 403
    assert client.patch(
        f"/api/partnerships/applications/{app_id}/status",
        headers=auth("tok_ind_other"),
        json={"status": "Accepted"},
    ).status_code == 403

    # 4. Owner rejects application cleanly & toggles Closed -> Active status
    res_rej = client.patch(
        f"/api/partnerships/applications/{app_id}/status",
        headers=auth("tok_ind_ok"),
        json={"status": "Rejected", "feedback": "Need clinical compliance clearance first."},
    )
    assert res_rej.status_code == 200
    assert res_rej.json()["status"] == "Rejected"

    res_close = client.patch(
        f"/api/partnerships/{opp_id}/status",
        headers=auth("tok_ind_ok"),
        json={"status": "Closed"},
    )
    assert res_close.status_code == 200
    assert res_close.json()["status"] == "Closed"

    # Closed opportunity blocks new applications (400)
    assert client.post(
        f"/api/partnerships/{opp_id}/apply",
        headers=auth("tok_stu2"),
        json={
            "teamName": "Late Team",
            "message": "Trying to apply after industry partner closed the offer.",
        },
    ).status_code == 400

    res_reopen = client.patch(
        f"/api/partnerships/{opp_id}/status",
        headers=auth("tok_ind_ok"),
        json={"status": "Active"},
    )
    assert res_reopen.status_code == 200
    assert res_reopen.json()["status"] == "Active"

    # 5. Date-range & Sector/Category analytics filtering
    res_2025 = client.get(
        "/api/analytics/overview?category=Healthcare&date_from=2025-01-01&date_to=2025-12-31",
        headers=auth("tok_admin"),
    )
    assert res_2025.status_code == 200
    ov_2025 = res_2025.json()
    assert ov_2025["kpis"]["totalChallenges"] == 1
    assert ov_2025["challengesByCategory"][0]["label"] == "Healthcare"
    assert ov_2025["challengesByDistrict"][0]["label"] == "Deoghar"

    res_2026 = client.get(
        "/api/analytics/overview?date_from=2026-01-01",
        headers=auth("tok_admin"),
    )
    assert res_2026.status_code == 200
    assert res_2026.json()["kpis"]["totalChallenges"] == 2
