"""Version 1 of the FinTwin API: one router per domain, mounted under /api/v1."""

from fastapi import APIRouter

from app.api.v1 import feedback, finance, imports, intelligence, jobs, simulations, system, voice
from app.api.v1.auth import router as auth_router

router = APIRouter()
router.include_router(auth_router, prefix="/auth", tags=["auth"])
for domain in (system, finance, intelligence, voice, simulations, jobs, imports, feedback):
    router.include_router(domain.router, tags=[domain.__name__.rsplit(".", 1)[-1]])
