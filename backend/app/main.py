from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.debates import router as debates_router

app = FastAPI(
    title="Council of LLMs",
    description="Multi-agent AI debate platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _health_payload() -> dict:
    return {"status": "ok", "version": "1.0.0"}


@app.get("/health")
def health_check():
    return _health_payload()


api_router = APIRouter(prefix="/api")


@api_router.get("/health")
def api_health_check():
    return _health_payload()


app.include_router(api_router)
app.include_router(debates_router)
