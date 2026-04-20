from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class AgentConfig(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    role: str = Field(..., min_length=1, max_length=100)
    model_id: str = Field(default="google/gemma-4-31b-it:free")
    persona: Optional[str] = None
    turn_order: int = Field(..., ge=0)


class CreateDebateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    topic: str = Field(..., min_length=10)
    agents: list[AgentConfig] = Field(..., min_length=2, max_length=5)
    max_turns: int = Field(default=10, ge=2, le=50)


class DebateResponse(BaseModel):
    id: str
    title: str
    topic: str
    status: str
    max_turns: int
    current_turn: int
    created_at: datetime
    agents: list[dict]


class AgentResponse(BaseModel):
    id: str
    debate_id: str
    name: str
    role: str
    model_id: str
    turn_order: int
    is_active: bool
