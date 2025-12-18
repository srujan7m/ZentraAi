"""
Planner Agent - Creates personalized learning roadmaps.
"""

from pathlib import Path
from typing import Any
from fastapi import APIRouter, HTTPException, Depends, Request
from pydantic import BaseModel

from shared.middleware import AuthenticatedUser, heavy_limit
from shared.models import get_model_router, AgentType
from shared.utils import create_response, safe_validate, get_logger

logger = get_logger(__name__)

router = APIRouter()

# Load prompt template
PROMPT_PATH = Path(__file__).parent.parent.parent / "shared" / "prompts" / "planner.md"
SYSTEM_PROMPT = PROMPT_PATH.read_text(encoding="utf-8") if PROMPT_PATH.exists() else ""


class Message(BaseModel):
    """Chat message."""
    role: str
    content: str


class PlannerRequest(BaseModel):
    """Planner agent request."""
    model: str = "planner-v1"
    messages: list[Message]
    temperature: float = 0.1
    max_tokens: int = 40000
    schema_version: str = "1.0"
    
    # Additional planner-specific fields
    diagnostic_results: dict[str, Any] | None = None
    user_goal: str | None = None
    availability_hours_per_week: int | None = None
    plan_type: str = "curriculum"  # "curriculum" or "schedule"
    time_horizon_weeks: int | None = None
    
    # Additional planner-specific fields
    diagnostic_results: dict[str, Any] | None = None
    user_goal: str | None = None
    availability_hours_per_week: int | None = None


@router.post("/planner")
# @heavy_limit
async def create_roadmap(
    request: Request,
    body: PlannerRequest,
    api_key: AuthenticatedUser,
):
    """
    Generate a personalized learning roadmap or schedule.
    
    Type 'curriculum': Creates a structured roadmap based on diagnostic results.
    Type 'schedule': Creates a day-by-day learning calendar.
    """
    logger.info("Planner request received", model=body.model, type=body.plan_type)
    
    # Build the user prompt
    user_content = ""
    for msg in body.messages:
        if msg.role == "user":
            user_content += msg.content + "\n"
    
    if body.diagnostic_results:
        user_content += f"\nDiagnostic Results: {body.diagnostic_results}"
    if body.user_goal:
        user_content += f"\nGoal: {body.user_goal}"
    if body.availability_hours_per_week:
        user_content += f"\nAvailability: {body.availability_hours_per_week} hours/week"
    if body.time_horizon_weeks:
        user_content += f"\nTime Horizon: {body.time_horizon_weeks} weeks"

    model_router = get_model_router()
    
    # Handle Schedule Mode
    if body.plan_type == "schedule":
        user_content += "\n\nCRITICAL: Output a day-by-day study schedule in JSON format."
        system_prompt = """
You are an expert Study Planner. Create a detailed day-by-day learning schedule.

Response JSON Schema:
{
  "schedule": [
    {
      "day": 1,
      "topic": "Topic Name",
      "activities": ["Read X", "Practice Y"],
      "time_minutes": 60
    }
  ],
  "summary": "Brief summary of the plan"
}
"""
        validation_schema = "schedule" # We will use generic validation or loose parsing
    else:
        system_prompt = SYSTEM_PROMPT
        validation_schema = "roadmap"
    
    try:
        response = await model_router.generate(
            agent_type=AgentType.PLANNER,
            prompt=user_content,
            system_prompt=system_prompt,
            temperature=body.temperature,
            max_tokens=body.max_tokens,
        )
    except Exception as e:
        logger.error("Model generation failed", error=str(e))
        raise HTTPException(status_code=500, detail=f"Model error: {str(e)}")
    
    # Parse Response
    import json
    import re
    
    if body.plan_type == "schedule":
         # Custom parsing for schedule since we don't have a rigid schema file for it yet
         # or we can reuse safe_validate if we add a schema. For now, loose parsing.
         content = response.content
         json_match = re.search(r"\{[\s\S]*\}", content)
         if json_match:
             try:
                 data = json.loads(json_match.group())
                 return create_response(
                    model=body.model,
                    payload=data,
                    payload_type="schedule",
                    human_summary=data.get("summary", "Schedule created."),
                    confidence=0.9
                 )
             except:
                 pass
         
         # Fallback
         return create_response(
            model=body.model,
            payload={"raw_response": content},
            payload_type="schedule",
            human_summary="Schedule generated (raw).",
            confidence=0.7
         )

    # Standard Roadmap Validation
    validation = safe_validate(response.content, "roadmap")
    
    if not validation.success:
        logger.warning(
            "Schema validation failed",
            errors=validation.errors,
            raw_response=response.content[:500],
        )
        return create_response(
            model=body.model,
            payload={"raw_response": response.content},
            payload_type="roadmap",
            human_summary="Roadmap generated but schema validation failed.",
            confidence=0.5,
            caveat=True,
            caveat_reason="; ".join(validation.errors),
            tokens_used=response.tokens_used,
        )
    
    # Post-process: Ensure all modules have resources
    if validation.data and validation.data.get("modules"):
        for module in validation.data["modules"]:
            if not module.get("resources") or len(module.get("resources", [])) == 0:
                # Add fallback resources based on module title
                title = module.get("title", "topic")
                search_query = title.replace(" ", "+").lower()
                module["resources"] = [
                    {
                        "title": f"YouTube: {title} Tutorial",
                        "url": f"https://www.youtube.com/results?search_query={search_query}+tutorial",
                        "type": "youtube",
                        "duration": "30 min"
                    },
                    {
                        "title": f"Web: Learn {title}",
                        "url": f"https://www.google.com/search?q={search_query}+tutorial+guide",
                        "type": "article",
                        "duration": "20 min"
                    }
                ]
                logger.info(f"Added fallback resources for module: {title}")
    
    # Extract human summary
    human_summary = "Learning roadmap generated successfully."
    if validation.data:
        goal = validation.data.get("goal", "your goal")
        weeks = validation.data.get("estimated_weeks", "N/A")
        modules = len(validation.data.get("modules", []))
        human_summary = f"Created a {weeks}-week roadmap for '{goal}' with {modules} modules."
    
    return create_response(
        model=body.model,
        payload=validation.data,
        payload_type="roadmap",
        human_summary=human_summary,
        confidence=0.9 if not validation.warnings else 0.8,
        caveat=response.caveat,
        caveat_reason=response.caveat_reason,
        tokens_used=response.tokens_used,
    )

