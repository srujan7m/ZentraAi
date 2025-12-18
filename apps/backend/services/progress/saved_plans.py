"""
Saved Lesson Plans - Store and manage user's learning plans.
"""

import json
import time
from pathlib import Path
from typing import Dict, List, Any, Optional
from datetime import datetime, timezone
from dataclasses import dataclass, asdict

from shared.utils import get_logger

logger = get_logger(__name__)

# File-based storage for prototype
DATA_DIR = Path(__file__).parent.parent.parent / "data"
PLANS_FILE = DATA_DIR / "saved_plans.json"

DATA_DIR.mkdir(exist_ok=True)
if not PLANS_FILE.exists():
    PLANS_FILE.write_text("{}", encoding="utf-8")


@dataclass
class LessonPlanItem:
    """A single item in a lesson plan."""
    item_id: str
    title: str
    description: str = ""
    duration_minutes: int = 30
    completed: bool = False
    completed_at: Optional[str] = None
    score: Optional[float] = None


@dataclass
class SavedPlan:
    """A saved lesson plan."""
    plan_id: str
    user_id: str
    title: str
    goal: str
    created_at: str
    items: List[Dict[str, Any]]
    progress_pct: float = 0.0
    total_items: int = 0
    completed_items: int = 0
    estimated_hours: float = 0.0
    difficulty: str = "intermediate"
    source: str = "planner"  # Which agent created it
    metadata: Dict[str, Any] = None


def _load_plans() -> Dict[str, Any]:
    """Load all plans from file."""
    try:
        if not PLANS_FILE.exists():
            return {}
        return json.loads(PLANS_FILE.read_text(encoding="utf-8"))
    except Exception as e:
        logger.error("Failed to load plans", error=str(e))
        return {}


def _save_plans(data: Dict[str, Any]):
    """Save plans to file."""
    try:
        PLANS_FILE.write_text(json.dumps(data, indent=2, default=str), encoding="utf-8")
    except Exception as e:
        logger.error("Failed to save plans", error=str(e))


def save_plan(
    user_id: str,
    title: str,
    goal: str,
    items: List[Dict[str, Any]],
    difficulty: str = "intermediate",
    source: str = "planner",
    metadata: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Save a lesson plan for a user.
    
    Args:
        user_id: User identifier
        title: Plan title
        goal: Learning goal
        items: List of plan items (topics, lessons, activities)
        difficulty: Difficulty level
        source: Which agent generated the plan
        metadata: Additional metadata
    
    Returns:
        The saved plan with ID
    """
    plan_id = f"plan_{int(time.time())}_{user_id[:8]}"
    
    # Calculate estimated hours
    total_minutes = sum(item.get("duration_minutes", 30) for item in items)
    
    plan = SavedPlan(
        plan_id=plan_id,
        user_id=user_id,
        title=title,
        goal=goal,
        created_at=datetime.now(timezone.utc).isoformat(),
        items=items,
        total_items=len(items),
        completed_items=0,
        progress_pct=0.0,
        estimated_hours=round(total_minutes / 60, 1),
        difficulty=difficulty,
        source=source,
        metadata=metadata or {}
    )
    
    data = _load_plans()
    if user_id not in data:
        data[user_id] = {"plans": []}
    
    data[user_id]["plans"].append(asdict(plan))
    _save_plans(data)
    
    logger.info("Plan saved", plan_id=plan_id, user_id=user_id, items=len(items))
    return asdict(plan)


def get_user_plans(user_id: str) -> List[Dict[str, Any]]:
    """Get all saved plans for a user."""
    data = _load_plans()
    if user_id not in data:
        return []
    return data[user_id].get("plans", [])


def get_plan_by_id(user_id: str, plan_id: str) -> Optional[Dict[str, Any]]:
    """Get a specific plan by ID."""
    plans = get_user_plans(user_id)
    for plan in plans:
        if plan.get("plan_id") == plan_id:
            return plan
    return None


def update_plan_progress(
    user_id: str,
    plan_id: str,
    item_index: int,
    completed: bool = True,
    score: Optional[float] = None
) -> Optional[Dict[str, Any]]:
    """
    Update progress on a plan item.
    
    Args:
        user_id: User identifier
        plan_id: Plan identifier
        item_index: Index of item to update
        completed: Whether item is completed
        score: Optional score achieved
    
    Returns:
        Updated plan or None if not found
    """
    data = _load_plans()
    if user_id not in data:
        return None
    
    plans = data[user_id].get("plans", [])
    for plan in plans:
        if plan.get("plan_id") == plan_id:
            items = plan.get("items", [])
            if 0 <= item_index < len(items):
                items[item_index]["completed"] = completed
                items[item_index]["completed_at"] = datetime.now(timezone.utc).isoformat() if completed else None
                if score is not None:
                    items[item_index]["score"] = score
                
                # Recalculate progress
                completed_count = sum(1 for item in items if item.get("completed", False))
                plan["completed_items"] = completed_count
                plan["progress_pct"] = round(completed_count / len(items) * 100, 1) if items else 0
                
                _save_plans(data)
                logger.info("Plan progress updated", plan_id=plan_id, progress=plan["progress_pct"])
                return plan
    
    return None


def delete_plan(user_id: str, plan_id: str) -> bool:
    """Delete a saved plan."""
    data = _load_plans()
    if user_id not in data:
        return False
    
    plans = data[user_id].get("plans", [])
    original_len = len(plans)
    data[user_id]["plans"] = [p for p in plans if p.get("plan_id") != plan_id]
    
    if len(data[user_id]["plans"]) < original_len:
        _save_plans(data)
        logger.info("Plan deleted", plan_id=plan_id)
        return True
    
    return False


def get_active_plan(user_id: str) -> Optional[Dict[str, Any]]:
    """Get the user's most recent incomplete plan."""
    plans = get_user_plans(user_id)
    
    # Sort by creation date, get most recent incomplete
    incomplete = [p for p in plans if p.get("progress_pct", 0) < 100]
    if incomplete:
        incomplete.sort(key=lambda x: x.get("created_at", ""), reverse=True)
        return incomplete[0]
    
    return None
