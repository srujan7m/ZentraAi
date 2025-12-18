"""
Badge Service - Creates verifiable badge claims.
"""

import hmac
import hashlib
import time
import uuid
from typing import Any
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from shared.middleware import AuthenticatedUser, default_limit
from shared.config import get_settings
from shared.utils import create_response, safe_validate, get_logger

logger = get_logger(__name__)
settings = get_settings()

router = APIRouter()


class EvidenceItem(BaseModel):
    """Evidence supporting badge award."""
    type: str  # assessment, project, lesson_completion, checkpoint
    id: str
    score: float | None = None
    completed_at: str | None = None
    url: str | None = None


class BadgeRequest(BaseModel):
    """Badge issuance request."""
    model: str = "badge-v1"
    user_id: str
    roadmap_id: str
    badge_name: str
    badge_description: str | None = None
    criteria: str | None = None
    evidence: list[EvidenceItem]
    schema_version: str = "1.0"


def create_signed_claim(badge_id: str, user_id: str, evidence: list[dict]) -> str:
    """Create HMAC-signed badge claim."""
    claim_data = f"{badge_id}:{user_id}:{len(evidence)}:{int(time.time())}"
    signature = hmac.new(
        settings.badge_signing_secret.encode(),
        claim_data.encode(),
        hashlib.sha256,
    ).hexdigest()
    return f"{claim_data}:{signature}"


def verify_evidence(evidence: list[EvidenceItem]) -> tuple[bool, list[str]]:
    """Verify that evidence meets badge requirements."""
    issues = []
    
    if not evidence:
        issues.append("No evidence provided")
        return False, issues
    
    # Check for minimum requirements
    scores = [e.score for e in evidence if e.score is not None]
    if scores:
        avg_score = sum(scores) / len(scores)
        if avg_score < 0.6:
            issues.append(f"Average score {avg_score:.0%} below 60% threshold")
    
    # Check for required evidence types
    types = {e.type for e in evidence}
    if "assessment" not in types:
        issues.append("Missing assessment evidence")
    
    return len(issues) == 0, issues


@router.post("/badge")
# @default_limit
async def issue_badge(
    request: BadgeRequest,
    api_key: AuthenticatedUser,
):
    """
    Validate evidence and issue a verifiable badge.
    
    Creates a cryptographically signed badge claim.
    """
    logger.info(
        "Badge request",
        user=request.user_id,
        badge=request.badge_name,
    )
    
    # Verify evidence
    is_valid, issues = verify_evidence(request.evidence)
    
    badge_id = f"badge_{uuid.uuid4().hex[:12]}"
    
    if not is_valid:
        return create_response(
            model=request.model,
            payload={
                "badge_id": badge_id,
                "status": "rejected",
                "issues": issues,
            },
            payload_type="badge",
            human_summary=f"Badge rejected: {'; '.join(issues)}",
            confidence=0.9,
        )
    
    # Create signed claim
    evidence_dicts = [e.model_dump() for e in request.evidence]
    signed_claim = create_signed_claim(badge_id, request.user_id, evidence_dicts)
    
    badge_data = {
        "badge_id": badge_id,
        "status": "issued",
        "signed_claim": signed_claim,
        "verify_url": f"/v1/badges/verify/{badge_id}",
        "issued_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "metadata": {
            "name": request.badge_name,
            "description": request.badge_description,
            "criteria": request.criteria,
            "issuer": {"name": "AI Agents Learning Platform"},
            "recipient": {"user_id": request.user_id},
        },
        "evidence": evidence_dicts,
    }
    
    # Validate against schema
    validation = safe_validate(badge_data, "badge")
    
    return create_response(
        model=request.model,
        payload=badge_data,
        payload_type="badge",
        human_summary=f"Badge '{request.badge_name}' issued to user {request.user_id}.",
        confidence=0.95,
    )


@router.get("/badges/verify/{badge_id}")
async def verify_badge(badge_id: str):
    """Verify a badge claim."""
    # In production, look up badge from database
    return {
        "badge_id": badge_id,
        "valid": True,
        "message": "Badge verification endpoint. In production, validates signed claims.",
    }
