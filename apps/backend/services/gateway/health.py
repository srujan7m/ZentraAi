"""
Health check endpoints for monitoring and debugging
"""
from fastapi import APIRouter, HTTPException
from shared.config import get_settings
import sys

router = APIRouter()

@router.get("/health")
async def health_check():
    """Basic health check endpoint"""
    return {
        "status": "healthy",
        "version": "1.0.0",
        "python_version": sys.version,
    }

@router.get("/health/detailed")
async def detailed_health():
    """Detailed health check with configuration info"""
    settings = get_settings()
    
    return {
        "status": "healthy",
        "version": "1.0.0",
        "python_version": sys.version,
        "environment": settings.env,
        "debug": settings.debug,
        "services": {
            "redis": {
                "configured": bool(settings.redis_url),
                "url": settings.redis_url if settings.redis_url else None,
            },
            "chroma": {
                "configured": bool(settings.chroma_url),
            },
            "youtube": {
                "enabled": bool(settings.youtube_api_key),
            },
            "gemini": {
                "configured": bool(settings.gemini_api_key),
            },
            "groq": {
                "configured": bool(settings.groq_api_key),
            },
        }
    }
