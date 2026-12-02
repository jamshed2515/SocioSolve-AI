from motor.motor_asyncio import AsyncIOMotorClient
from app.config.settings import settings
import logging

logger = logging.getLogger(__name__)

client: AsyncIOMotorClient = None
db = None


async def connect_to_mongo():
    """Create MongoDB Atlas connection on startup."""
    global client, db
    try:
        client = AsyncIOMotorClient(settings.mongodb_uri)
        db = client[settings.DATABASE_NAME]
        await client.admin.command("ping")
        logger.info("Connected to MongoDB - database: '%s'", settings.DATABASE_NAME)
        await create_indexes()
    except Exception as e:
        logger.error("MongoDB connection failed: %s", e)
        raise


async def close_mongo_connection():
    global client
    if client:
        client.close()
        logger.info("MongoDB connection closed.")


async def create_indexes():
    """Create required database indexes."""

    # One MongoDB profile per Firebase account
    # (partial: ignores legacy docs without a uid)
    await db.users.create_index(
        "firebase_uid",
        unique=True,
        partialFilterExpression={"firebase_uid": {"$type": "string"}},
    )
    await db.users.create_index("email", unique=True)
    await db.users.create_index([("role", 1), ("approval_status", 1)])

    # Password reset tokens
    await db.users.create_index("reset_token")

    # Refresh tokens
    await db.refresh_tokens.create_index("token")
    await db.refresh_tokens.create_index(
        "expires_at", expireAfterSeconds=0
    )

    # Module 4 – Proposals, Reviews, Documents & Status History indexes
    await db.proposals.create_index("proposalCode", unique=True)
    await db.proposals.create_index("challengeId")
    await db.proposals.create_index("authorId")
    await db.proposals.create_index("verifiedMemberIds")
    await db.proposals.create_index("status")
    await db.proposals.create_index("createdAt")
    await db.proposal_reviews.create_index(
        [("proposalId", 1), ("reviewerId", 1)],
        unique=True,
    )
    await db.proposal_review_history.create_index(
        [("proposalId", 1), ("timestamp", 1)]
    )
    await db.proposal_status_history.create_index(
        [("proposalId", 1), ("timestamp", 1)]
    )
    await db.proposal_documents.create_index("proposalId")
    await db.proposal_documents.create_index("uploadedBy")
    await db.notifications.create_index(
        [("userId", 1), ("createdAt", -1)]
    )

    # Module 3 – Teams, Join Requests, Invitations, Discussions,
    # Tasks, Meetings, Milestones & Notifications
    try:
        from app.modules.team_collaboration.models.team_model import (
            create_team_indexes,
        )
        from app.modules.team_collaboration.models.join_request_model import (
            create_join_request_indexes,
        )
        from app.modules.team_collaboration.models.invitation_model import (
            create_invitation_indexes,
        )
        from app.modules.team_collaboration.models.discussion_model import (
            create_discussion_indexes,
        )
        from app.modules.team_collaboration.models.task_model import (
            create_task_indexes,
        )
        from app.modules.team_collaboration.models.meeting_model import (
            create_meeting_indexes,
        )
        from app.modules.team_collaboration.models.milestone_model import (
            create_milestone_indexes,
        )
        from app.modules.team_collaboration.models.notification_model import (
            create_notification_indexes,
        )

        await create_team_indexes(db)
        await create_join_request_indexes(db)
        await create_invitation_indexes(db)
        await create_discussion_indexes(db)
        await create_task_indexes(db)
        await create_meeting_indexes(db)
        await create_milestone_indexes(db)
        await create_notification_indexes(db)

    except Exception as m3_err:
        logger.warning(
            "Could not initialize Module 3 indexes: %s",
            m3_err,
        )

    # Module 2 – Societal Challenges indexes
    await db.challenges.create_index(
        [("title", "text"), ("description", "text")]
    )
    await db.challenges.create_index("category")
    await db.challenges.create_index("status")
    await db.challenges.create_index("authorId")
    await db.challenges.create_index(
        [("status", 1), ("createdAt", -1)]
    )

    # Module 6 – Industry Partnerships, Organizations & Impact Analytics indexes
    await db.partnerships.create_index("industryUserId")
    await db.partnerships.create_index("status")
    await db.partnerships.create_index("type")
    await db.partnerships.create_index("targetCategories")
    await db.partnerships.create_index("createdAt")
    await db.partnership_applications.create_index("partnershipId")
    await db.partnership_applications.create_index("applicantUserId")
    await db.partnership_applications.create_index("status")
    await db.partnership_applications.create_index(
        [("partnershipId", 1), ("teamId", 1)],
        unique=True,
        partialFilterExpression={"teamId": {"$type": "objectId"}},
    )
    await db.organizations.create_index("orgType")
    await db.organizations.create_index("district")
    await db.organizations.create_index("isVerified")
    await db.organizations.create_index("ownerUserId")
    await db.impact_records.create_index("recordType")
    await db.impact_records.create_index("district")
    await db.impact_records.create_index("category")

    logger.info("✅ Database indexes created.")


def get_database():
    """Return the active database instance."""
    return db
