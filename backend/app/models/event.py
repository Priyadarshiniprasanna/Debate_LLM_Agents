from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class DebateEvent(BaseModel):
    id: str
    debate_id: str
    event_type: str
    agent_id: Optional[str]
    content: Optional[str]
    turn_number: Optional[int]
    token_count: Optional[int]
    created_at: datetime
    metadata: dict = {}
