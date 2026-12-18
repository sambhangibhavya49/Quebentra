"""FastAPI application entrypoint for Smart Lending MVP."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import acceptance, applications, auth, kfs, lifecycle, risk, verification

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="Smart Lending MVP Backend with FastAPI, Supabase, Web3.py, and IPFS.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(applications.router)
app.include_router(kfs.router)
app.include_router(acceptance.router)
app.include_router(verification.router)
app.include_router(lifecycle.router)
app.include_router(risk.router)


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    """Basic health check endpoint."""
    return {"status": "ok"}
