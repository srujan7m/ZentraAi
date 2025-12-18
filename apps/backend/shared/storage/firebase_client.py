"""
Firebase Firestore client for data storage.
"""

import firebase_admin
from firebase_admin import credentials, firestore
from typing import Any
from functools import lru_cache

from shared.config import get_settings


class FirebaseClient:
    """
    Firebase Firestore client wrapper.
    Handles initialization and provides async-friendly methods.
    """

    def __init__(self) -> None:
        self.settings = get_settings()
        self._db: firestore.Client | None = None
        self._initialize()

    def _initialize(self) -> None:
        """Initialize Firebase Admin SDK."""
        if firebase_admin._apps:
            # Already initialized
            self._db = firestore.client()
            return
        
        try:
            cred = None
            # Option 1: Direct Environment Variables (Best for Railway/Vercel)
            if self.settings.firebase_client_email and self.settings.firebase_private_key:
                # Handle possible escaped newlines in private key
                private_key = self.settings.firebase_private_key.replace("\\n", "\n")
                cred_dict = {
                    "type": "service_account",
                    "project_id": self.settings.firebase_project_id,
                    "private_key_id": "direct_env_var",
                    "private_key": private_key,
                    "client_email": self.settings.firebase_client_email,
                    "client_id": "direct_env_var",
                    "auth_uri": "https://accounts.google.com/o/oauth2/auth",
                    "token_uri": "https://oauth2.googleapis.com/token",
                    "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
                    "client_x509_cert_url": f"https://www.googleapis.com/robot/v1/metadata/x509/{self.settings.firebase_client_email}"
                }
                cred = credentials.Certificate(cred_dict)
            
            # Option 2: JSON String/Path (Legacy/Local/Docker Fallback)
            if not cred and (self.settings.firebase_credentials_path or __import__('os').path.exists("firebase-credentials.json")):
                cred_val = self.settings.firebase_credentials_path or "firebase-credentials.json"
                # Check if it's a JSON string (starts with curly brace)
                if cred_val.strip().startswith("{"):
                    import json
                    try:
                        cred_dict = json.loads(cred_val)
                        cred = credentials.Certificate(cred_dict)
                    except json.JSONDecodeError:
                         # Fallback: treat as path even if it looks like JSON but failed
                        cred = credentials.Certificate(cred_val)
                else:
                    # Treat as file path
                    if __import__('os').path.exists(cred_val):
                         cred = credentials.Certificate(cred_val)
                    else:
                         print(f"Warning: Credential file {cred_val} not found")

            if cred:
                firebase_admin.initialize_app(cred, {
                    "projectId": self.settings.firebase_project_id,
                })
            else:
                # Use default credentials (for Cloud Run, GCE, etc.)
                firebase_admin.initialize_app()
            
            self._db = firestore.client()
        except Exception as e:
            print(f"Warning: Firebase initialization failed: {e}")
            self._db = None

    @property
    def db(self) -> firestore.Client:
        """Get Firestore client."""
        if self._db is None:
            raise RuntimeError("Firebase not initialized")
        return self._db

    # User Profiles
    async def get_user_profile(self, user_id: str) -> dict[str, Any] | None:
        """Get user profile by ID."""
        doc = self.db.collection("users").document(user_id).get()
        return doc.to_dict() if doc.exists else None

    async def save_user_profile(self, user_id: str, data: dict[str, Any]) -> None:
        """Save or update user profile."""
        self.db.collection("users").document(user_id).set(data, merge=True)

    # Roadmaps
    async def get_roadmap(self, roadmap_id: str) -> dict[str, Any] | None:
        """Get roadmap by ID."""
        doc = self.db.collection("roadmaps").document(roadmap_id).get()
        return doc.to_dict() if doc.exists else None

    async def save_roadmap(self, roadmap_id: str, data: dict[str, Any]) -> None:
        """Save roadmap."""
        self.db.collection("roadmaps").document(roadmap_id).set(data)

    async def get_user_roadmaps(self, user_id: str) -> list[dict[str, Any]]:
        """Get all roadmaps for a user."""
        docs = self.db.collection("roadmaps").where("user_id", "==", user_id).stream()
        return [doc.to_dict() for doc in docs]

    async def delete_roadmap(self, roadmap_id: str) -> None:
        """Delete roadmap."""
        self.db.collection("roadmaps").document(roadmap_id).delete()

    # Lessons
    async def get_lesson(self, lesson_id: str) -> dict[str, Any] | None:
        """Get lesson by ID."""
        doc = self.db.collection("lessons").document(lesson_id).get()
        return doc.to_dict() if doc.exists else None

    async def save_lesson(self, lesson_id: str, data: dict[str, Any]) -> None:
        """Save lesson."""
        self.db.collection("lessons").document(lesson_id).set(data)

    # Assessments
    async def save_assessment_result(
        self, user_id: str, question_id: str, result: dict[str, Any]
    ) -> None:
        """Save assessment result."""
        self.db.collection("assessment_results").add({
            "user_id": user_id,
            "question_id": question_id,
            **result,
        })

    async def get_user_assessment_history(
        self, user_id: str, limit: int = 50
    ) -> list[dict[str, Any]]:
        """Get assessment history for a user."""
        docs = (
            self.db.collection("assessment_results")
            .where("user_id", "==", user_id)
            .order_by("timestamp", direction=firestore.Query.DESCENDING)
            .limit(limit)
            .stream()
        )
        return [doc.to_dict() for doc in docs]

    # Badges
    async def save_badge(self, badge_id: str, data: dict[str, Any]) -> None:
        """Save badge."""
        self.db.collection("badges").document(badge_id).set(data)

    async def get_badge(self, badge_id: str) -> dict[str, Any] | None:
        """Get badge by ID."""
        doc = self.db.collection("badges").document(badge_id).get()
        return doc.to_dict() if doc.exists else None

    async def get_user_badges(self, user_id: str) -> list[dict[str, Any]]:
        """Get all badges for a user."""
        docs = self.db.collection("badges").where("user_id", "==", user_id).stream()
        return [doc.to_dict() for doc in docs]

    # RL Signals
    async def log_rl_signal(self, user_id: str, signal: dict[str, Any]) -> None:
        """Log RL signal for offline training."""
        self.db.collection("rl_signals").add({
            "user_id": user_id,
            **signal,
        })


_client: FirebaseClient | None = None


def get_firebase_client() -> FirebaseClient:
    """Get or create the global Firebase client."""
    global _client
    if _client is None:
        _client = FirebaseClient()
    return _client
