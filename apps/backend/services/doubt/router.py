"""
Doubt Assistant Agent - RAG-powered Q&A with citations.
Enhanced to use Gemini's base knowledge when no documents are provided.
"""

from pathlib import Path
from typing import Any
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from shared.middleware import AuthenticatedUser, default_limit
from shared.models import get_model_router, AgentType
from shared.utils import create_response, get_logger

logger = get_logger(__name__)

router = APIRouter()

# Load prompt template
PROMPT_PATH = Path(__file__).parent.parent.parent / "shared" / "prompts" / "doubt_assistant.md"
SYSTEM_PROMPT = PROMPT_PATH.read_text(encoding="utf-8") if PROMPT_PATH.exists() else ""

# System prompt for general knowledge mode (no documents)
GENERAL_KNOWLEDGE_PROMPT = """
You are a helpful teaching assistant with expertise in programming, technology, and various academic subjects.

## Your Role
Help learners understand concepts by providing clear, accurate explanations with examples.
You have access to general knowledge and can teach topics from basics to advanced.

## Guidelines
1. **Be Educational**: Explain concepts clearly with examples
2. **Be Structured**: Use step-by-step explanations when teaching
3. **Be Encouraging**: Support the learning process
4. **Provide Code Examples**: When teaching programming, include working code in fenced code blocks
5. **Suggest Next Steps**: Recommend what to learn next

## Response Format
Respond in well-formatted Markdown:
- Use # for main title, ## for sections, ### for subsections
- Use **bold** for important terms
- Use bullet points and numbered lists
- Use fenced code blocks with language specification (```python, ```javascript, etc.)
- Use > for tips or important notes
- Use tables when comparing concepts

Do NOT wrap your response in JSON. Write directly in Markdown.
"""



class Message(BaseModel):
    """Chat message."""
    role: str
    content: str


class Document(BaseModel):
    """Context document."""
    id: str
    title: str | None = None
    text: str
    url: str | None = None


class DoubtRequest(BaseModel):
    """Doubt assistant request."""
    model: str = "doubt-v1"
    messages: list[Message]
    documents: list[Document] | None = None
    current_lesson: dict[str, Any] | None = None
    user_profile: dict[str, Any] | None = None
    user_id: str = "default_user"  # For personalization
    temperature: float = 0.5
    max_tokens: int = 8192
    schema_version: str = "1.0"
    use_general_knowledge: bool = True  # New: Allow general knowledge when no docs


@router.post("/doubt-assistant")
# @default_limit
async def answer_doubt(
    request: DoubtRequest,
    api_key: AuthenticatedUser,
):
    """
    Answer learner questions with citations.
    
    Uses RAG when documents are provided, or Gemini's general knowledge
    when no documents are available. Personalizes responses based on user history.
    """
    from shared.activity import log_activity, get_user_context, get_chat_history, ActivityLogger, get_user_profile
    from services.progress.router import get_user_progress_data
    from services.progress.saved_plans import get_user_plans, get_active_plan
    
    logger.info("Doubt request", message_count=len(request.messages), user_id=request.user_id)
    
    # Get personalization context and history
    user_context = get_user_context(request.user_id)
    chat_history = get_chat_history(request.user_id, limit=5)
    
    # Get detailed user progress data
    user_progress = await get_user_progress_data(request.user_id)
    user_stats = user_progress.get("stats", {"lessons": 0, "quizzes": 0, "avg_score": 0.0, "difficulty_level": "Beginner"})
    user_history = user_progress.get("history", [])
    
    # Get user profile from activity logger
    profile_data = get_user_profile(request.user_id)
    user_profile_info = profile_data.get("profile", {})
    activity_stats = profile_data.get("stats", {})
    
    # Get saved courses/plans
    saved_plans = get_user_plans(request.user_id)
    active_plan = get_active_plan(request.user_id)
    
    # Build detailed progress context
    progress_context = f"""
## User Learning Progress (from logs):
- **Lessons Completed**: {user_stats.get('lessons', 0)}
- **Quizzes Taken**: {user_stats.get('quizzes', 0)}
- **Average Quiz Score**: {user_stats.get('avg_score', 0)}%
- **Current Level**: {user_stats.get('difficulty_level', 'Beginner')}
- **Videos Analyzed**: {activity_stats.get('videos_analyzed', 0)}
- **Chat Messages**: {activity_stats.get('chat_messages', 0)}
- **Topics of Interest**: {', '.join(user_profile_info.get('topics_of_interest', [])) or 'None recorded yet'}

## Saved Courses/Learning Plans ({len(saved_plans)} total):
"""
    
    # Add saved plans info
    if saved_plans:
        for plan in saved_plans:
            progress_context += f"- **{plan.get('title', 'Untitled')}**: {plan.get('progress_pct', 0)}% complete ({plan.get('completed_items', 0)}/{plan.get('total_items', 0)} items), Difficulty: {plan.get('difficulty', 'Unknown')}\n"
    else:
        progress_context += "- No courses saved yet.\n"
    
    # Add active plan details
    if active_plan:
        progress_context += f"\n### Currently Active Course: {active_plan.get('title', 'Unknown')}\n"
        progress_context += f"- Goal: {active_plan.get('goal', 'Not specified')}\n"
        progress_context += f"- Progress: {active_plan.get('progress_pct', 0)}%\n"
        progress_context += f"- Estimated Hours: {active_plan.get('estimated_hours', 0)}\n"
        
        # Add items
        items = active_plan.get("items", [])
        if items:
            progress_context += "- Topics/Modules:\n"
            for i, item in enumerate(items[:10]):  # Show first 10
                status = "✅" if item.get("completed") else "⬜"
                progress_context += f"  {status} {item.get('title', f'Item {i+1}')}\n"
    
    # Add recent history
    if user_history:
        recent_items = user_history[-5:]  # Last 5 items
        progress_context += "\n### Recent Learning Activity:\n"
        for item in recent_items:
            progress_context += f"- {item.get('item_type', 'item').title()}: {item.get('title', 'Unknown')} (Score: {item.get('score', 'N/A')})\n"
    
    # Check if we have documents
    has_documents = request.documents and len(request.documents) > 0
    
    # Build context from documents
    docs_context = ""
    if has_documents:
        docs_context = "\n\n".join([
            f"[{doc.id}] {doc.title or 'Document'}: {doc.text[:1500]}"
            for doc in request.documents
        ])
    
    # Build conversation (current session)
    conversation = "\n".join([
        f"{msg.role.upper()}: {msg.content}"
        for msg in request.messages
    ])
    
    # Add lesson context
    lesson_context = ""
    if request.current_lesson:
        title = request.current_lesson.get('title', 'N/A')
        content = request.current_lesson.get('content', '')
        lesson_context = f"\n## Current Lesson Context\nTitle: {title}\n"
        if content:
             lesson_context += f"Lesson Content:\n{content[:5000]}\n"
    
    
    # --- HYBRID PROMPT STRATEGY ---
    # Use GENERAL_KNOWLEDGE_PROMPT for teaching (returns markdown)
    # Use SYSTEM_PROMPT for RAG mode (returns JSON with citations)
    
    # If no documents provided, use general knowledge prompt for markdown output
    if not has_documents:
        system_prompt = GENERAL_KNOWLEDGE_PROMPT
    else:
        system_prompt = SYSTEM_PROMPT or GENERAL_KNOWLEDGE_PROMPT
    
    user_prompt = f"""
{user_context}

{progress_context}

{chat_history}

{lesson_context}

Available Documents (RAG Context):
{docs_context if docs_context else "No specific documents provided."}

INSTRUCTIONS:
1. Answer the user's latest question.
2. **If the user asks about their learning progress, scores, or history, use the "User Learning Progress" data above to give accurate, specific answers.**
3. **Combine information** from the 'Available Documents' AND your own General Knowledge.
4. If the documents contain relevant info, cite them using [Source ID].
5. If documents are missing or incomplete, rely on your general knowledge to provide a complete, helpful answer.
6. Adapt your teaching style to the user's profile context above.
7. **IMPORTANT**: Respond in well-formatted Markdown. Do NOT wrap your response in JSON.

Conversation:
{conversation}
"""

    # We allow the model to run unless strictly forbidden (which we don't really support anymore per requirements)
    mode = "hybrid"

    model_router = get_model_router()
    
    try:
        response = await model_router.generate(
            agent_type=AgentType.DOUBT,
            prompt=user_prompt,
            system_prompt=system_prompt,
            temperature=request.temperature,
            max_tokens=request.max_tokens,
        )
    except Exception as e:
        logger.error("Model error", error=str(e))
        raise HTTPException(status_code=500, detail=str(e))
    
    # Parse response
    import json
    import re
    
    content = response.content
    
    # Default payload - assume markdown response
    payload = {
        "answer": content,
        "citations": [],
        "confidence": 0.8,
        "mode": mode,
    }
    
    # Only try JSON parsing if we used RAG mode with documents
    # Otherwise the response should be clean markdown
    if has_documents:
        json_match = re.search(r"\{[\s\S]*\}", content)
        if json_match:
            try:
                parsed = json.loads(json_match.group())
                # Only use parsed answer if it exists
                if parsed.get("answer"):
                    payload = {
                        "answer": parsed.get("answer"),
                        "citations": parsed.get("citations", []),
                        "confidence": parsed.get("confidence", 0.8),
                        "mode": mode,
                        "topic": parsed.get("topic"),
                        "key_concepts": parsed.get("key_concepts", []),
                        "code_examples": parsed.get("code_examples", []),
                        "next_topics": parsed.get("next_topics", []),
                        "function_call": parsed.get("function_call"),
                    }
            except json.JSONDecodeError:
                pass
    else:
        # Clean markdown mode - strip any accidental JSON wrapper
        if content.strip().startswith('{') and '"answer"' in content:
            try:
                parsed = json.loads(content)
                if parsed.get("answer"):
                    payload["answer"] = parsed.get("answer")
            except json.JSONDecodeError:
                # Try to extract just the answer field
                answer_match = re.search(r'"answer"\s*:\s*"((?:[^"\\]|\\.)*)"\s*[,}]', content, re.DOTALL)
                if answer_match:
                    # Unescape the string
                    payload["answer"] = answer_match.group(1).replace('\\"', '"').replace('\\n', '\n')
    
    # Create summary
    summary = payload["answer"][:500].replace('\n', ' ').strip()
    if len(payload["answer"]) > 500:
        summary += "..."
    
    # Log the chat activity WITH ANSWER for history
    last_message = request.messages[-1].content if request.messages else ""
    log_activity(
        request.user_id,
        ActivityLogger.CHAT_MESSAGE,
        {
            "question": last_message[:1000], # Store more context
            "answer": payload["answer"][:1000],  # Store answer for context
            "mode": mode,
            "topics": payload.get("key_concepts", []) or extract_topics(last_message),
            "has_code": "```" in payload.get("answer", ""),
        }
    )
    
    
    note = ""
    return create_response(
        model=request.model,
        payload=payload,
        payload_type="doubt_response",
        human_summary=summary + note,
        confidence=payload["confidence"],
        sources=payload.get("citations", []),
        function_call=payload.get("function_call"),
    )


def extract_topics(text: str) -> list:
    """Simple topic extraction from text."""
    import re
    # Extract capitalized words and technical terms
    words = re.findall(r'\b[A-Za-z]{4,}\b', text.lower())
    stopwords = {'this', 'that', 'with', 'from', 'have', 'been', 'will', 'about', 'what', 'learn', 'help', 'want', 'need', 'please', 'could', 'would'}
    topics = [w for w in words if w not in stopwords]
    return list(dict.fromkeys(topics))[:5]  # Unique, max 5
