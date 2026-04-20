import asyncio
import logging

from app.db.queries import (
    get_agents,
    get_debate,
    get_recent_messages,
    increment_turn,
    log_event,
    update_debate_status,
)
from app.gateway.model_gateway import ModelGateway

logger = logging.getLogger(__name__)

gateway = ModelGateway()

# In-memory store of active debates. Phase 4 moves this to Redis.
active_debates: dict[str, bool] = {}


def build_message_history(recent_messages: list[dict]) -> list[dict]:
    """Convert DB event rows into OpenRouter message format."""
    messages: list[dict] = []
    for msg in recent_messages:
        content = f"[{msg['agent_name']} - {msg['agent_role']}]: {msg['content']}"
        messages.append({"role": "assistant", "content": content})
    return messages


async def run_debate_loop(debate_id: str, token_queues: dict) -> None:
    """Core debate loop — runs as a background async task."""
    active_debates[debate_id] = True

    try:
        debate = get_debate(debate_id)
        if not debate:
            return

        agents = get_agents(debate_id)
        if not agents:
            return

        update_debate_status(debate_id, "running")
        log_event(debate_id, "debate_started")

        max_turns = debate["max_turns"]
        turn = 0
        agent_index = 0

        while turn < max_turns and active_debates.get(debate_id, False):
            agent = agents[agent_index % len(agents)]
            turn += 1
            agent_index += 1

            queue = token_queues.get(debate_id)
            if queue:
                await queue.put({
                    "type": "turn_started",
                    "agent_id": agent["id"],
                    "agent_name": agent["name"],
                    "agent_role": agent["role"],
                    "turn_number": turn,
                })

            log_event(debate_id, "turn_started", agent_id=agent["id"], turn_number=turn)

            recent = get_recent_messages(debate_id, limit=6)
            messages = build_message_history(recent)

            if not messages:
                messages = [{
                    "role": "user",
                    "content": f"Begin the debate on: {debate['topic']}",
                }]
            else:
                messages.append({
                    "role": "user",
                    "content": f"Continue the debate. It is now {agent['name']}'s turn to respond.",
                })

            full_response = ""
            try:
                async for token in gateway.stream_completion(
                    model_id=agent["model_id"],
                    messages=messages,
                    system_prompt=agent["system_prompt"],
                ):
                    full_response += token
                    if queue:
                        await queue.put({
                            "type": "token",
                            "agent_id": agent["id"],
                            "agent_name": agent["name"],
                            "token": token,
                            "turn_number": turn,
                        })
            except Exception as exc:
                logger.exception("OpenRouter call failed for debate %s", debate_id)
                if queue:
                    await queue.put({
                        "type": "error",
                        "agent_id": agent["id"],
                        "message": str(exc),
                    })
                full_response = f"[Error: {exc}]"

            log_event(
                debate_id=debate_id,
                event_type="agent_message",
                content=full_response,
                agent_id=agent["id"],
                turn_number=turn,
            )
            increment_turn(debate_id)

            if queue:
                await queue.put({
                    "type": "turn_complete",
                    "agent_id": agent["id"],
                    "agent_name": agent["name"],
                    "turn_number": turn,
                    "full_content": full_response,
                })

            await asyncio.sleep(1.0)

        update_debate_status(debate_id, "ended")
        log_event(debate_id, "debate_ended")

        queue = token_queues.get(debate_id)
        if queue:
            await queue.put({"type": "debate_ended", "turn_number": turn})

    except Exception:
        logger.exception("Debate loop crashed for %s", debate_id)
        update_debate_status(debate_id, "ended")
    finally:
        active_debates.pop(debate_id, None)


def stop_debate(debate_id: str) -> None:
    """Signal the debate loop to stop after the current turn."""
    active_debates[debate_id] = False
