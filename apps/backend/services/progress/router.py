"""
Progress Tracking Service - Stores and retrieves user learning progress.
Now uses Firebase Firestore for storage.
"""

import datetime
from datetime import timezone
from typing import Dict, Any, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from shared.middleware import AuthenticatedUser
from shared.utils import create_response, get_logger
from shared.storage.firebase_client import get_firebase_client

logger = get_logger(__name__)

router = APIRouter()

# Get Firebase client
db = get_firebase_client()


class ProgressUpdate(BaseModel):
    user_id: str
    item_type: str  # 'lesson', 'quiz'
    item_id: str
    title: str
    score: Optional[float] = None
    completed_at: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


async def get_user_progress_data(user_id: str) -> Dict[str, Any]:
    """Get user progress data from Firestore."""
    try:
        doc = db.db.collection("user_progress").document(user_id).get()
        if doc.exists:
            return doc.to_dict()
        return {"history": [], "stats": {"lessons": 0, "quizzes": 0, "avg_score": 0.0, "difficulty_level": "Beginner"}}
    except Exception as e:
        logger.error("Failed to get progress from Firebase", error=str(e))
        return {"history": [], "stats": {"lessons": 0, "quizzes": 0, "avg_score": 0.0, "difficulty_level": "Beginner"}}


async def save_user_progress_data(user_id: str, data: Dict[str, Any]):
    """Save user progress data to Firestore."""
    try:
        db.db.collection("user_progress").document(user_id).set(data)
    except Exception as e:
        logger.error("Failed to save progress to Firebase", error=str(e))


@router.post("/progress/update")
async def update_progress(update: ProgressUpdate, _api_key: AuthenticatedUser):
    """Record completion of a learning item."""
    logger.info(f"📝 Progress update received", user_id=update.user_id, item_type=update.item_type, title=update.title)
    
    user_data = await get_user_progress_data(update.user_id)
    
    # Add to history
    entry = update.dict()
    if not entry.get("completed_at"):
        entry["completed_at"] = datetime.datetime.now(timezone.utc).isoformat()
        
    user_data["history"].append(entry)
    
    # Update stats
    if update.item_type == "lesson":
        user_data["stats"]["lessons"] = user_data["stats"].get("lessons", 0) + 1
        logger.info(f"✅ Lesson completed", title=update.title, total_lessons=user_data["stats"]["lessons"])
    elif update.item_type == "quiz":
        current_total = user_data["stats"].get("quizzes", 0)
        current_avg = user_data["stats"].get("avg_score", 0.0)
        new_score = update.score or 0.0
        
        # Incremental average
        new_avg = ((current_avg * current_total) + new_score) / (current_total + 1) if current_total >= 0 else new_score
        
        user_data["stats"]["quizzes"] = current_total + 1
        user_data["stats"]["avg_score"] = round(new_avg, 2)
        
        # Adaptive Difficulty Logic
        current_level = user_data["stats"].get("difficulty_level", "Beginner")
        
        if user_data["stats"]["quizzes"] >= 3:
            if new_avg >= 85 and current_level == "Beginner":
                current_level = "Intermediate"
            elif new_avg >= 85 and current_level == "Intermediate":
                current_level = "Advanced"
            elif new_avg < 50 and current_level == "Advanced":
                current_level = "Intermediate"
            elif new_avg < 50 and current_level == "Intermediate":
                current_level = "Beginner"
                
        user_data["stats"]["difficulty_level"] = current_level
    
    await save_user_progress_data(update.user_id, user_data)
    
    return create_response(
        model="progress-v1",
        payload={"status": "updated", "stats": user_data["stats"]},
        payload_type="progress_update",
        human_summary=f"Progress saved. Current Level: {user_data['stats'].get('difficulty_level', 'Beginner')}"
    )


class FlashcardReview(BaseModel):
    user_id: str
    card_front: str
    rating: str  # 'easy', 'hard'


@router.post("/progress/flashcards/review")
async def review_flashcard(review: FlashcardReview, _api_key: AuthenticatedUser):
    """Record a flashcard review."""
    user_data = await get_user_progress_data(review.user_id)
    
    if "flashcards" not in user_data:
        user_data["flashcards"] = {}
        
    card_id = str(hash(review.card_front))
    
    card_data = user_data["flashcards"].get(card_id, {
        "front": review.card_front, 
        "box": 0, 
        "reviews": 0,
        "last_review": None
    })
    
    card_data["last_review"] = datetime.datetime.now(timezone.utc).isoformat()
    card_data["reviews"] += 1
    
    if review.rating == "easy":
        card_data["box"] += 1
    else:
        card_data["box"] = 1
        
    user_data["flashcards"][card_id] = card_data
    
    # Update total cards reviewed stat
    stats = user_data.get("stats", {})
    stats["cards_reviewed"] = stats.get("cards_reviewed", 0) + 1
    user_data["stats"] = stats
    
    await save_user_progress_data(review.user_id, user_data)
    
    return create_response(
        model="progress-v1",
        payload={"status": "reviewed", "card": card_data},
        payload_type="flashcard_update",
        human_summary=f"Card reviewed. Moved to Box {card_data['box']}"
    )


@router.get("/progress/{user_id}")
async def get_progress(user_id: str, _api_key: AuthenticatedUser):
    """Get progress for a user."""
    default_stats = {"lessons": 0, "quizzes": 0, "avg_score": 0.0, "difficulty_level": "Beginner"}
    user_data = await get_user_progress_data(user_id)
    
    # Ensure all required keys exist in stats
    if "stats" not in user_data:
        user_data["stats"] = default_stats.copy()
    else:
        for key, value in default_stats.items():
            if key not in user_data["stats"]:
                user_data["stats"][key] = value
    
    return create_response(
        model="progress-v1",
        payload=user_data,
        payload_type="user_progress",
        human_summary=f"Level: {user_data['stats']['difficulty_level']}. Completed: {user_data['stats']['lessons']} lessons, {user_data['stats']['quizzes']} quizzes."
    )
