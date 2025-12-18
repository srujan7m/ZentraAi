"""
Model Router - Routes requests between Gemini (90%) and Local LLM (10%).
Implements fallback logic and caveat flagging.
"""

import json
import httpx
import google.generativeai as genai
from openai import AsyncOpenAI
from enum import Enum
from typing import Any
from dataclasses import dataclass, field
from fastapi import HTTPException

from shared.config import get_settings


class ModelTarget(str, Enum):
    """Target model for routing."""
    GEMINI = "gemini"
    GROQ = "groq"  # Fallback when Gemini fails
    LOCAL_LLM = "local_llm"


class AgentType(str, Enum):
    """Agent types for routing decisions."""
    PLANNER = "planner"
    RETRIEVER = "retriever"
    COMPOSER = "composer"
    ASSESSMENT = "assessment"
    DOUBT = "doubt"
    RL_CONTROLLER = "rl_controller"
    BADGE = "badge"
    SUMMARIZE = "summarize"


# Routing configuration: which agents prefer which model
ROUTING_CONFIG: dict[AgentType, ModelTarget] = {
    AgentType.PLANNER: ModelTarget.GEMINI,
    AgentType.RETRIEVER: ModelTarget.GEMINI,
    AgentType.COMPOSER: ModelTarget.GEMINI,
    AgentType.ASSESSMENT: ModelTarget.GEMINI,
    AgentType.DOUBT: ModelTarget.GEMINI,
    AgentType.RL_CONTROLLER: ModelTarget.GEMINI,
    AgentType.BADGE: ModelTarget.LOCAL_LLM,  # Lightweight validation
    AgentType.SUMMARIZE: ModelTarget.LOCAL_LLM,  # Fast summarization
}


@dataclass
class ModelResponse:
    """Response from model inference."""
    content: str
    model_used: str
    target: ModelTarget
    caveat: bool = False
    caveat_reason: str | None = None
    tokens_used: int = 0
    latency_ms: float = 0.0
    raw_response: dict[str, Any] = field(default_factory=dict)


class ModelRouter:
    """
    Routes AI requests between Gemini, Groq, and Local LLM.
    
    Strategy:
    - 90% of workload goes to Gemini (complex tasks)
    - 10% goes to Local LLM (summarization, lightweight tasks)
    - Fallback to Groq if Gemini fails
    - Fallback to Local LLM if both Gemini and Groq fail
    """

    def __init__(self) -> None:
        self.settings = get_settings()
        self._gemini_configured = False
        self._groq_configured = False
        self._groq_client: AsyncOpenAI | None = None
        self._configure_gemini()
        self._configure_groq()
        
        # Response caching with TTL (for repeated identical prompts)
        self._response_cache: dict[str, tuple[ModelResponse, float]] = {}
        self._cache_ttl = 300  # 5 minutes TTL
        self._max_cache_size = 100  # Max cached responses
        
        # Gemini CachedContent cache (reuse across requests)
        self._gemini_caches: dict[str, Any] = {}

    def _configure_gemini(self) -> None:
        """Configure Gemini API client."""
        if self.settings.gemini_api_key:
            # Initialize key index
            self._current_key_index = 0
            # Set initial key
            keys = self.settings.gemini_api_keys
            if keys:
                genai.configure(api_key=keys[0])
            else:
                genai.configure(api_key=self.settings.gemini_api_key)
            self._gemini_configured = True

    def _configure_groq(self) -> None:
        """Configure Groq API client."""
        if self.settings.groq_api_key and self.settings.groq_enabled:
            self._groq_client = AsyncOpenAI(
                api_key=self.settings.groq_api_key,
                base_url="https://api.groq.com/openai/v1",
            )
            self._groq_configured = True
            print("✅ Groq API configured as PRIMARY (Gemini as fallback)")

    def get_target(self, agent_type: AgentType) -> ModelTarget:
        """Determine which model to use based on agent type."""
        # GROQ is now the default for text-based tasks
        if self._groq_configured:
            return ModelTarget.GROQ
        
        # Fallback to Gemini if Groq not available
        if self._gemini_configured:
            return ModelTarget.GEMINI
        
        # Last resort: local LLM
        if self.settings.local_llm_enabled:
            return ModelTarget.LOCAL_LLM
        
        return ModelTarget.GEMINI  # Will fail but provides error message

    async def generate(
        self,
        agent_type: AgentType,
        prompt: str,
        system_prompt: str | None = None,
        images: list[Any] | None = None,
        temperature: float = 0.7,
        max_tokens: int = 4096,
        force_target: ModelTarget | None = None,
    ) -> ModelResponse:
        """
        Generate a response using the appropriate model.
        
        Priority: Groq (default) -> Gemini (fallback) -> Local LLM (last resort)
        Note: Images require Gemini (Groq doesn't support images well)
        
        Args:
            agent_type: Type of agent making the request
            prompt: User/input prompt
            system_prompt: Optional system instructions
            images: Optional list of images (PIL or bytes)
            temperature: Creativity parameter (0.0-1.0)
            max_tokens: Maximum output tokens
            force_target: Override routing decision
        
        Returns:
            ModelResponse with content and metadata
        """
        import time
        import hashlib
        start_time = time.time()
        
        # Check response cache for identical prompts (skip if images provided)
        if not images and temperature <= 0.3:  # Only cache deterministic requests
            cache_key = hashlib.md5(f"{prompt}:{system_prompt}:{max_tokens}".encode()).hexdigest()
            if cache_key in self._response_cache:
                cached_response, cached_time = self._response_cache[cache_key]
                if (time.time() - cached_time) < self._cache_ttl:
                    cached_response.latency_ms = 0.1  # Indicate cache hit
                    return cached_response
                else:
                    del self._response_cache[cache_key]  # Expired
        else:
            cache_key = None
        
        # Images require Gemini (Groq doesn't support images well)
        if images and self._gemini_configured:
            target = ModelTarget.GEMINI
        else:
            target = force_target or self.get_target(agent_type)
        
        try:
            # Try primary target
            if target == ModelTarget.GROQ:
                response = await self._call_groq(
                    prompt, system_prompt, temperature, max_tokens
                )
            elif target == ModelTarget.GEMINI:
                response = await self._call_gemini(
                    prompt, system_prompt, images, temperature, max_tokens
                )
            else:
                response = await self._call_local_llm(
                    prompt, system_prompt, temperature, max_tokens
                )
            
            response.latency_ms = (time.time() - start_time) * 1000
            
            # Store in cache if applicable
            if cache_key:
                # Limit cache size
                if len(self._response_cache) >= self._max_cache_size:
                    # Remove oldest entries
                    oldest_keys = sorted(self._response_cache.keys(), 
                                        key=lambda k: self._response_cache[k][1])[:10]
                    for k in oldest_keys:
                        del self._response_cache[k]
                self._response_cache[cache_key] = (response, time.time())
            
            return response
            
        except Exception as e:
            # Fallback logic: Groq failed -> Try Gemini -> Try Local LLM
            if target == ModelTarget.GROQ:
                # First try Gemini as fallback
                if self._gemini_configured:
                    try:
                        print(f"⚠️ Groq failed, trying Gemini fallback: {str(e)[:100]}")
                        response = await self._call_gemini(
                            prompt, system_prompt, images, temperature, max_tokens
                        )
                        response.caveat = True
                        response.caveat_reason = f"Groq failed, used Gemini: {str(e)}"
                        response.latency_ms = (time.time() - start_time) * 1000
                        return response
                    except Exception as gemini_error:
                        print(f"⚠️ Gemini also failed: {str(gemini_error)[:100]}")
                        # Continue to local LLM fallback
                
                # Then try local LLM as last resort
                if self.settings.local_llm_enabled:
                    try:
                        response = await self._call_local_llm(
                            prompt, system_prompt, temperature, max_tokens
                        )
                        response.caveat = True
                        response.caveat_reason = f"Groq and Gemini failed, used local LLM: {str(e)}"
                        response.latency_ms = (time.time() - start_time) * 1000
                        return response
                    except Exception as fallback_error:
                        raise RuntimeError(
                            f"All models failed (Groq, Gemini, Local LLM): {e}, {fallback_error}"
                        )
            
            # Gemini failed -> Try Groq -> Try Local LLM
            elif target == ModelTarget.GEMINI:
                    try:
                        response = await self._call_local_llm(
                            prompt, system_prompt, temperature, max_tokens
                        )
                        response.caveat = True
                        response.caveat_reason = f"Gemini and Groq failed, used local LLM: {str(e)}"
                        response.latency_ms = (time.time() - start_time) * 1000
                        return response
                    except Exception as fallback_error:
                        raise RuntimeError(
                            f"All models failed (Gemini, Groq, Local LLM): {e}, {fallback_error}"
                        )
            raise

    async def _call_gemini(
        self,
        prompt: str,
        system_prompt: str | None,
        images: list[Any] | None,
        temperature: float,
        max_tokens: int,
    ) -> ModelResponse:
        """Call Gemini API with Caching and Retry Logic."""
        import asyncio
        import google.api_core.exceptions
        
        if not self._gemini_configured:
            raise ValueError("Gemini API key not configured")

        async def _make_request():
             # Caching logic for heavy system prompts
            if system_prompt and len(system_prompt) > 1000:
                import hashlib
                from google.generativeai import caching
                import datetime

                h = hashlib.md5(system_prompt.encode()).hexdigest()
                cache_id = f"sys_{h}"
                
                try:
                    # Try to reuse or create cache
                    cached_content = caching.CachedContent.create(
                        model="models/gemini-2.5-flash",
                        display_name=cache_id,
                        system_instruction=system_prompt,
                        contents=[],
                        ttl=datetime.timedelta(minutes=60),
                    )
                    
                    model = genai.GenerativeModel.from_cached_content(cached_content=cached_content)
                    
                    content = [prompt]
                    if images:
                        content.extend(images)

                    response = await model.generate_content_async(
                        content,
                        generation_config=genai.GenerationConfig(
                            temperature=temperature,
                            max_output_tokens=max_tokens,
                        )
                    )
                    
                    return ModelResponse(
                        content=response.text,
                        model_used="gemini-2.5-flash-cached",
                        target=ModelTarget.GEMINI,
                        tokens_used=response.usage_metadata.total_token_count if response.usage_metadata else 0,
                        raw_response={"candidates": len(response.candidates), "cached": True},
                    )
                    
                except Exception:
                    pass # Fallback to standard if cache fails

            # Standard non-cached path
            model = genai.GenerativeModel(
                model_name="gemini-2.5-flash",
                system_instruction=system_prompt,
                generation_config=genai.GenerationConfig(
                    temperature=temperature,
                    max_output_tokens=max_tokens,
                ),
            )
            
            content = [prompt]
            if images:
                content.extend(images)
                
            response = await model.generate_content_async(content)
            
            return ModelResponse(
                content=response.text,
                model_used="gemini-2.5-flash",
                target=ModelTarget.GEMINI,
                tokens_used=response.usage_metadata.total_token_count if response.usage_metadata else 0,
                raw_response={"candidates": len(response.candidates) if response.candidates else 0},
            )

        # Key Rotation and Retry Logic
        api_keys = self.settings.gemini_api_keys
        if not api_keys:
             # Should be covered by _gemini_configured but safe fallback
             api_keys = [self.settings.gemini_api_key]

        # Use a localized index to try all keys if needed, starting from current global index
        start_index = getattr(self, '_current_key_index', 0)
        total_keys = len(api_keys)
        
        # Try each key once
        for i in range(total_keys):
            current_index = (start_index + i) % total_keys
            current_key = api_keys[current_index]
            
            # Configure with current key
            genai.configure(api_key=current_key)
            
            # Update global index so next request starts here (load balancing/stickiness)
            self._current_key_index = current_index
            
            try:
                # Try request with simple retry for transient network errors
                for attempt in range(2):
                    try:
                        return await _make_request()
                    except (google.api_core.exceptions.ServiceUnavailable, google.api_core.exceptions.DeadlineExceeded):
                        if attempt == 1: raise # Re-raise to trigger key rotation
                        await asyncio.sleep(1)
            
            except google.api_core.exceptions.ResourceExhausted:
                # Quota exceeded for this key -> Try next key
                print(f"⚠️ Quota exceeded for key ...{current_key[-4:]}. Rotating...")
                continue
                
            except Exception as e:
                # Fatal error for this key, or other API error -> Try next key if looks like auth/permission
                if "403" in str(e) or "API_KEY_INVALID" in str(e):
                     print(f"⚠️ Invalid key ...{current_key[-4:]}. Rotating...")
                     continue
                raise e # Other errors (bad prompt, etc) should fail fast

        raise RuntimeError("All Gemini API keys exhausted or failed.")

    async def _call_groq(
        self,
        prompt: str,
        system_prompt: str | None,
        temperature: float,
        max_tokens: int,
    ) -> ModelResponse:
        """Call Groq API (OpenAI-compatible) as fallback."""
        if not self._groq_client:
            raise ValueError("Groq API not configured")
        
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})
        
        try:
            response = await self._groq_client.chat.completions.create(
                model=self.settings.groq_model,
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
            )
            
            content = response.choices[0].message.content or ""
            tokens_used = response.usage.total_tokens if response.usage else 0
            
            return ModelResponse(
                content=content,
                model_used=f"groq/{self.settings.groq_model}",
                target=ModelTarget.GROQ,
                tokens_used=tokens_used,
                raw_response={"model": response.model, "id": response.id},
            )
        except Exception as e:
            raise RuntimeError(f"Groq API call failed: {e}")

    async def _call_local_llm(
        self,
        prompt: str,
        system_prompt: str | None,
        temperature: float,
        max_tokens: int,
    ) -> ModelResponse:
        """Call local LLM (Ollama API)."""
        full_prompt = f"{system_prompt}\n\n{prompt}" if system_prompt else prompt
        
        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.post(
                self.settings.local_llm_endpoint,
                json={
                    "model": self.settings.local_llm_model,
                    "prompt": full_prompt,
                    "stream": False,
                    "options": {
                        "temperature": temperature,
                        "num_predict": max_tokens,
                    },
                },
            )
            response.raise_for_status()
            data = response.json()
        
        return ModelResponse(
            content=data.get("response", ""),
            model_used=self.settings.local_llm_model,
            target=ModelTarget.LOCAL_LLM,
            tokens_used=data.get("eval_count", 0),
            raw_response=data,
        )


# Global router instance
_router: ModelRouter | None = None


def get_model_router() -> ModelRouter:
    """Get or create the global model router."""
    global _router
    if _router is None:
        _router = ModelRouter()
    return _router
