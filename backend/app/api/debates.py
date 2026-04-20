import asyncio
import json

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from app.db.queries import (
    create_agent,
    create_debate,
    get_agents,
    get_debate,
    log_event,
)
from app.models.debate import CreateDebateRequest
from app.services.debate_service import run_debate_loop, stop_debate
from app.services.persona_service import build_system_prompt

router = APIRouter(prefix="/api/debates", tags=["debates"])

# Shared token queues: debate_id -> asyncio.Queue
token_queues: dict[str, asyncio.Queue] = {}


@router.post("")
async def create_debate_endpoint(request: CreateDebateRequest):
    """Create a new debate plus its agents."""
    debate = create_debate(
        title=request.title,
        topic=request.topic,
        max_turns=request.max_turns,
    )
    debate_id = debate["id"]

    agents = []
    for agent_config in sorted(request.agents, key=lambda a: a.turn_order):
        system_prompt = build_system_prompt(
            name=agent_config.name,
            role=agent_config.role,
            topic=request.topic,
            persona=agent_config.persona,
        )
        agent = create_agent(
            debate_id=debate_id,
            name=agent_config.name,
            role=agent_config.role,
            model_id=agent_config.model_id,
            system_prompt=system_prompt,
            turn_order=agent_config.turn_order,
        )
        agents.append(agent)

    log_event(debate_id, "debate_created")

    return {"debate": debate, "agents": agents}


@router.post("/{debate_id}/start")
async def start_debate(debate_id: str):
    """Start a debate — kicks off the agent loop in the background."""
    debate = get_debate(debate_id)
    if not debate:
        raise HTTPException(status_code=404, detail="Debate not found")
    if debate["status"] != "draft":
        raise HTTPException(
            status_code=400,
            detail=f"Cannot start debate with status: {debate['status']}",
        )

    token_queues[debate_id] = asyncio.Queue()
    asyncio.create_task(run_debate_loop(debate_id, token_queues))

    return {"status": "started", "debate_id": debate_id}


@router.get("/{debate_id}/stream")
async def stream_debate(debate_id: str):
    """SSE endpoint — streams tokens from the debate loop to the browser."""

    async def event_generator():
        queue = token_queues.get(debate_id)
        if not queue:
            yield 'data: {"type": "not_started"}\n\n'
            return

        while True:
            try:
                event = await asyncio.wait_for(queue.get(), timeout=30.0)
                yield f"data: {json.dumps(event)}\n\n"
                if event.get("type") == "debate_ended":
                    break
            except asyncio.TimeoutError:
                yield 'data: {"type": "ping"}\n\n'

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/{debate_id}")
async def get_debate_endpoint(debate_id: str):
    """Get current debate state plus its agents."""
    debate = get_debate(debate_id)
    if not debate:
        raise HTTPException(status_code=404, detail="Debate not found")
    agents = get_agents(debate_id)
    return {"debate": debate, "agents": agents}


@router.post("/{debate_id}/end")
async def end_debate(debate_id: str):
    """Manually end a debate after the current turn."""
    stop_debate(debate_id)
    return {"status": "ending", "debate_id": debate_id}
