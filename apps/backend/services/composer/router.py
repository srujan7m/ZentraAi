"""
Composer Agent - Synthesizes lessons from retrieved documents.
"""

from pathlib import Path
from typing import Any
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from shared.middleware import AuthenticatedUser, heavy_limit
from shared.models import get_model_router, AgentType
from shared.utils import create_response, safe_validate, get_logger

logger = get_logger(__name__)

router = APIRouter()
# Trigger reload for prompt update

# Load prompt template
PROMPT_PATH = Path(__file__).parent.parent.parent / "shared" / "prompts" / "composer.md"
SYSTEM_PROMPT = PROMPT_PATH.read_text(encoding="utf-8") if PROMPT_PATH.exists() else ""


class DocumentInput(BaseModel):
    """Input document for composition."""
    id: str
    title: str | None = None
    text: str
    url: str | None = None
    source_type: str = "article"


class ComposerRequest(BaseModel):
    """Composer agent request."""
    model: str = "composer-v1"
    topic: str
    documents: list[DocumentInput]
    difficulty: str = "intermediate"
    temperature: float = 0.3
    max_tokens: int = 8192
    schema_version: str = "1.0"
    lesson_template: str | None = None


@router.post("/composer")
# @heavy_limit  # TODO: fix rate limiting
async def compose_lesson(
    request: ComposerRequest,
    api_key: AuthenticatedUser,
):
    """
    Compose a structured lesson from documents.
    
    Synthesizes retrieved documents into a coherent lesson with
    objectives, notes, quiz seeds, and citations.
    """
    logger.info(
        "Composer request",
        topic=request.topic,
        doc_count=len(request.documents),
    )
    
    # Build the prompt with documents
    docs_text = "\n\n".join([
        f"--- Document {i+1}: {doc.title or doc.id} ---\nType: {doc.source_type}\nURL: {doc.url}\nContent:\n{doc.text[:3000]}"
        for i, doc in enumerate(request.documents)
    ])
    
    user_prompt = f"""
Topic: {request.topic}
Target Difficulty: {request.difficulty}

Documents to synthesize:
{docs_text}

Create a comprehensive lesson from these documents.
"""
    
    # Call the model
    model_router = get_model_router()
    
    try:
        response = await model_router.generate(
            agent_type=AgentType.COMPOSER,
            prompt=user_prompt,
            system_prompt=SYSTEM_PROMPT,
            temperature=request.temperature,
            max_tokens=request.max_tokens,
        )
    except Exception as e:
        logger.error("Model generation failed", error=str(e))
        raise HTTPException(status_code=500, detail=f"Model error: {str(e)}")
    
    # Parse and validate
    validation = safe_validate(response.content, "lesson")
    
    if not validation.success:
        logger.warning("Schema validation failed", errors=validation.errors)
        return create_response(
            model=request.model,
            payload={"raw_response": response.content},
            payload_type="lesson",
            human_summary="Lesson generated but validation failed.",
            confidence=0.5,
            caveat=True,
            caveat_reason="; ".join(validation.errors),
            tokens_used=response.tokens_used,
        )
    
    # Build response
    lesson = validation.data
    human_summary = f"Created lesson '{lesson.get('title', request.topic)}' with {len(lesson.get('items', []))} items and {len(lesson.get('quiz_seed', []))} quiz questions."
    
    return create_response(
        model=request.model,
        payload=lesson,
        payload_type="lesson",
        human_summary=human_summary,
        sources=[{"id": d.id, "url": d.url, "title": d.title} for d in request.documents if d.url],
        confidence=0.85 if not validation.warnings else 0.75,
        caveat=response.caveat,
        caveat_reason=response.caveat_reason,
        tokens_used=response.tokens_used,
    )
