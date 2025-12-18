"""
Roadmap Service - Stores and retrieves user learning roadmaps.
Uses Firebase Firestore for storage.
"""

from typing import Dict, Any, List
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from shared.middleware import AuthenticatedUser
from shared.utils import get_logger
from shared.storage.firebase_client import get_firebase_client

logger = get_logger(__name__)

router = APIRouter()

db = get_firebase_client()


class SaveRoadmapRequest(BaseModel):
    userId: str
    technology: str
    level: str
    roadmap: List[Dict[str, Any]]  # modules array


@router.post("/roadmap/save")
async def save_roadmap(request: SaveRoadmapRequest, _api_key: AuthenticatedUser):
    """Save a learning roadmap to Firebase."""
    try:
        roadmap_data = {
            "userId": request.userId,
            "technology": request.technology,
            "level": request.level,
            "modules": request.roadmap,
            "status": "active",
            "progress": 0,
            "createdAt": __import__('datetime').datetime.now().isoformat()
        }
        
        # Save to Firebase
        doc_ref = db.db.collection("roadmaps").document()
        doc_ref.set(roadmap_data)
        
        return {
            "success": True,
            "roadmap": {"id": doc_ref.id, **roadmap_data}
        }
    except Exception as e:
        logger.error("Failed to save roadmap", error=str(e))
        raise HTTPException(status_code=500, detail=f"Failed to save roadmap: {str(e)}")


@router.get("/roadmap/list")
async def list_roadmaps(userId: str, _api_key: AuthenticatedUser):
    """Get all roadmaps for a user from Firebase."""
    try:
        if not userId:
            return {"roadmaps": []}
        
        # Query roadmaps for this user
        docs = (
            db.db.collection("roadmaps")
            .where("userId", "==", userId)
            .stream()
        )
        
        roadmaps = []
        for doc in docs:
            data = doc.to_dict()
            data["id"] = doc.id
            roadmaps.append(data)
        
        # Sort by createdAt descending
        roadmaps.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
        
        return {"roadmaps": roadmaps}
    except Exception as e:
        logger.error("Failed to fetch roadmaps", error=str(e))
        raise HTTPException(status_code=500, detail=f"Failed to fetch roadmaps: {str(e)}")


@router.delete("/roadmap/delete")
async def delete_roadmap(roadmap_id: str, user_id: str, _api_key: AuthenticatedUser):
    """Delete a roadmap from Firebase."""
    try:
        # Verify ownership
        roadmap = await db.get_roadmap(roadmap_id)
        if not roadmap:
             raise HTTPException(status_code=404, detail="Roadmap not found")
        
        # Check userId field (might be camelCase in DB)
        owner_id = roadmap.get("userId") or roadmap.get("user_id")
        if owner_id != user_id:
             raise HTTPException(status_code=403, detail="Not authorized to delete this roadmap")
             
        await db.delete_roadmap(roadmap_id)
        return {"success": True}
    except HTTPException as he:
        raise he
    except Exception as e:
        logger.error("Failed to delete roadmap", error=str(e))
        raise HTTPException(status_code=500, detail=f"Failed to delete roadmap: {str(e)}")
