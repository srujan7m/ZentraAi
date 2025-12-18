"""
User Activity Logger - Tracks all user behavior for personalization.
"""

import json
import time
from pathlib import Path
from typing import Dict, List, Any, Optional
from datetime import datetime, timedelta, timezone
from collections import Counter

from shared.utils import get_logger

logger = get_logger(__name__)

# File-based storage for prototype
DATA_DIR = Path(__file__).parent.parent.parent / "data"
ACTIVITY_FILE = DATA_DIR / "user_activity.json"

# Ensure data directory exists
DATA_DIR.mkdir(exist_ok=True)

if not ACTIVITY_FILE.exists():
    ACTIVITY_FILE.write_text("{}", encoding="utf-8")


class ActivityLogger:
    """Logs and analyzes user activity for personalization."""
    
    # Activity types
    VIDEO_ANALYZED = "video_analyzed"
    LESSON_COMPLETED = "lesson_completed"
    QUIZ_TAKEN = "quiz_taken"
    TOPIC_SEARCHED = "topic_searched"
    CHAT_MESSAGE = "chat_message"
    AGENT_USED = "agent_used"
    FUNCTION_CALLED = "function_called"
    SESSION_START = "session_start"
    SESSION_END = "session_end"
    PAGE_VIEW = "page_view"
    
    def __init__(self):
        self._cache = None
        self._cache_time = 0
        self._cache_ttl = 5  # 5 seconds cache
    
    def _load_data(self) -> Dict[str, Any]:
        """Load activity data from file with caching."""
        now = time.time()
        if self._cache is not None and (now - self._cache_time) < self._cache_ttl:
            return self._cache
        
        try:
            if not ACTIVITY_FILE.exists():
                return {}
            self._cache = json.loads(ACTIVITY_FILE.read_text(encoding="utf-8"))
            self._cache_time = now
            return self._cache
        except Exception as e:
            logger.error("Failed to load activity data", error=str(e))
            return {}
    
    def _save_data(self, data: Dict[str, Any]):
        """Save activity data to file."""
        try:
            ACTIVITY_FILE.write_text(json.dumps(data, indent=2, default=str), encoding="utf-8")
            self._cache = data
            self._cache_time = time.time()
        except Exception as e:
            logger.error("Failed to save activity data", error=str(e))
    
    def log(
        self, 
        user_id: str, 
        activity_type: str, 
        data: Dict[str, Any],
        metadata: Optional[Dict[str, Any]] = None
    ) -> bool:
        """
        Log a user activity.
        
        Args:
            user_id: User identifier
            activity_type: Type of activity (use class constants)
            data: Activity-specific data
            metadata: Optional additional metadata
        
        Returns:
            True if logged successfully
        """
        try:
            all_data = self._load_data()
            
            if user_id not in all_data:
                all_data[user_id] = {
                    "activities": [],
                    "profile": {
                        "created_at": datetime.now(timezone.utc).isoformat(),
                        "topics_of_interest": [],
                        "preferred_difficulty": "intermediate",
                        "learning_style": "visual",
                        "total_sessions": 0,
                        "total_time_minutes": 0
                    },
                    "stats": {
                        "videos_analyzed": 0,
                        "lessons_completed": 0,
                        "quizzes_taken": 0,
                        "chat_messages": 0,
                        "agents_used": Counter(),
                        "topics_explored": Counter()
                    }
                }
            
            # Create activity entry
            activity = {
                "type": activity_type,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "data": data,
                "metadata": metadata or {}
            }
            
            # Append to activities (keep last 500)
            all_data[user_id]["activities"].append(activity)
            if len(all_data[user_id]["activities"]) > 500:
                all_data[user_id]["activities"] = all_data[user_id]["activities"][-500:]
            
            # Update stats
            stats = all_data[user_id]["stats"]
            if activity_type == self.VIDEO_ANALYZED:
                stats["videos_analyzed"] += 1
                if "topics" in data:
                    for topic in data.get("topics", []):
                        if isinstance(stats["topics_explored"], dict):
                            stats["topics_explored"][topic] = stats["topics_explored"].get(topic, 0) + 1
                        
            elif activity_type == self.LESSON_COMPLETED:
                stats["lessons_completed"] += 1
                
            elif activity_type == self.QUIZ_TAKEN:
                stats["quizzes_taken"] += 1
                
            elif activity_type == self.CHAT_MESSAGE:
                stats["chat_messages"] += 1
                
            elif activity_type == self.AGENT_USED:
                agent = data.get("agent", "unknown")
                if isinstance(stats["agents_used"], dict):
                    stats["agents_used"][agent] = stats["agents_used"].get(agent, 0) + 1
            
            # Update topics of interest from activity
            if "topics" in data:
                profile = all_data[user_id]["profile"]
                existing = set(profile.get("topics_of_interest", []))
                existing.update(data["topics"][:5])
                profile["topics_of_interest"] = list(existing)[:20]  # Keep top 20
            
            self._save_data(all_data)
            logger.info("Activity logged", user_id=user_id, activity_type=activity_type)
            return True
            
        except Exception as e:
            logger.error("Failed to log activity", error=str(e))
            return False
    
    def get_user_activities(
        self, 
        user_id: str, 
        activity_type: Optional[str] = None,
        limit: int = 50
    ) -> List[Dict[str, Any]]:
        """Get recent activities for a user."""
        data = self._load_data()
        if user_id not in data:
            return []
        
        activities = data[user_id].get("activities", [])
        
        if activity_type:
            activities = [a for a in activities if a.get("type") == activity_type]
        
        return activities[-limit:]
    
    def get_user_profile(self, user_id: str) -> Dict[str, Any]:
        """Get user profile with preferences and stats."""
        data = self._load_data()
        if user_id not in data:
            return {
                "exists": False,
                "profile": {},
                "stats": {}
            }
        
        return {
            "exists": True,
            "profile": data[user_id].get("profile", {}),
            "stats": data[user_id].get("stats", {})
        }
    
    def get_personalization_context(self, user_id: str) -> str:
        """
        Generate a personalization context string for AI prompts.
        This provides the AI with user-specific information.
        """
        data = self._load_data()
        if user_id not in data:
            return "New user with no learning history."
        
        user_data = data[user_id]
        profile = user_data.get("profile", {})
        stats = user_data.get("stats", {})
        activities = user_data.get("activities", [])
        
        # Recent activity analysis
        recent = activities[-20:] if activities else []
        recent_topics = []
        recent_agents = []
        
        for act in recent:
            if "topics" in act.get("data", {}):
                recent_topics.extend(act["data"]["topics"])
            if act.get("type") == self.AGENT_USED:
                recent_agents.append(act.get("data", {}).get("agent", ""))
        
        # Build context
        context_parts = []
        
        # User level
        topics = profile.get("topics_of_interest", [])
        if topics:
            context_parts.append(f"User's topics of interest: {', '.join(topics[:5])}")
        
        difficulty = profile.get("preferred_difficulty", "intermediate")
        context_parts.append(f"Preferred difficulty level: {difficulty}")
        
        # Stats
        if stats.get("videos_analyzed", 0) > 0:
            context_parts.append(f"Has analyzed {stats['videos_analyzed']} videos")
        if stats.get("lessons_completed", 0) > 0:
            context_parts.append(f"Completed {stats['lessons_completed']} lessons")
        if stats.get("quizzes_taken", 0) > 0:
            context_parts.append(f"Taken {stats['quizzes_taken']} quizzes")
        
        # Recent focus
        if recent_topics:
            top_recent = Counter(recent_topics).most_common(3)
            context_parts.append(f"Recently focused on: {', '.join([t[0] for t in top_recent])}")
        
        if not context_parts:
            return "User is just getting started with the platform."
        
        return "User Context:\n- " + "\n- ".join(context_parts)

    def get_chat_history(self, user_id: str, limit: int = 5) -> str:
        """
        Get recent chat history formatted for LLM context.
        """
        activities = self.get_user_activities(user_id, self.CHAT_MESSAGE, limit=limit)
        if not activities:
            return ""
            
        history = []
        for act in activities:
            data = act.get("data", {})
            q = data.get("question", "")
            a = data.get("answer", "")
            if q and a:
                history.append(f"User: {q}\nAssistant: {a}")
        
        if not history:
            return ""
            
        return "Recent Conversation History:\n" + "\n\n".join(history)
    
    def update_profile(
        self, 
        user_id: str, 
        updates: Dict[str, Any]
    ) -> bool:
        """Update user profile preferences."""
        try:
            data = self._load_data()
            if user_id not in data:
                data[user_id] = {
                    "activities": [],
                    "profile": {},
                    "stats": {}
                }
            
            data[user_id]["profile"].update(updates)
            self._save_data(data)
            return True
        except Exception:
            return False


# Singleton instance
_activity_logger = ActivityLogger()


def log_activity(user_id: str, activity_type: str, data: Dict[str, Any], metadata: Optional[Dict[str, Any]] = None) -> bool:
    """Log a user activity. Convenience function."""
    return _activity_logger.log(user_id, activity_type, data, metadata)


def get_user_activity(user_id: str, activity_type: Optional[str] = None, limit: int = 50) -> List[Dict[str, Any]]:
    """Get user activities. Convenience function."""
    return _activity_logger.get_user_activities(user_id, activity_type, limit)


def get_user_context(user_id: str) -> str:
    """Get personalization context for AI. Convenience function."""
    return _activity_logger.get_personalization_context(user_id)


def get_chat_history(user_id: str, limit: int = 5) -> str:
    """Get formatted chat history. Convenience function."""
    return _activity_logger.get_chat_history(user_id, limit)


def get_user_profile(user_id: str) -> Dict[str, Any]:
    """Get user profile. Convenience function."""
    return _activity_logger.get_user_profile(user_id)


def update_user_profile(user_id: str, updates: Dict[str, Any]) -> bool:
    """Update user profile. Convenience function."""
    return _activity_logger.update_profile(user_id, updates)
