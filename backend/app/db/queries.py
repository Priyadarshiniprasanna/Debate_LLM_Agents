import json
import uuid
from typing import Optional

from .connection import get_connection


def create_debate(title: str, topic: str, max_turns: int) -> dict:
    conn = get_connection()
    cursor = conn.cursor()
    try:
        debate_id = str(uuid.uuid4())
        cursor.execute(
            """
            INSERT INTO debates (id, title, topic, status, max_turns, current_turn)
            VALUES (%s, %s, %s, 'draft', %s, 0)
            RETURNING id, title, topic, status, max_turns, current_turn, created_at
            """,
            (debate_id, title, topic, max_turns),
        )
        row = cursor.fetchone()
        conn.commit()
        return {
            "id": str(row[0]),
            "title": row[1],
            "topic": row[2],
            "status": row[3],
            "max_turns": row[4],
            "current_turn": row[5],
            "created_at": row[6],
        }
    finally:
        cursor.close()
        conn.close()


def create_agent(
    debate_id: str,
    name: str,
    role: str,
    model_id: str,
    system_prompt: str,
    turn_order: int,
) -> dict:
    conn = get_connection()
    cursor = conn.cursor()
    try:
        agent_id = str(uuid.uuid4())
        cursor.execute(
            """
            INSERT INTO agents (id, debate_id, name, role, model_id, system_prompt, turn_order)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            RETURNING id, debate_id, name, role, model_id, turn_order, is_active
            """,
            (agent_id, debate_id, name, role, model_id, system_prompt, turn_order),
        )
        row = cursor.fetchone()
        conn.commit()
        return {
            "id": str(row[0]),
            "debate_id": str(row[1]),
            "name": row[2],
            "role": row[3],
            "model_id": row[4],
            "turn_order": row[5],
            "is_active": row[6],
        }
    finally:
        cursor.close()
        conn.close()


def get_debate(debate_id: str) -> Optional[dict]:
    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "SELECT id, title, topic, status, max_turns, current_turn, created_at "
            "FROM debates WHERE id = %s",
            (debate_id,),
        )
        row = cursor.fetchone()
        if not row:
            return None
        return {
            "id": str(row[0]),
            "title": row[1],
            "topic": row[2],
            "status": row[3],
            "max_turns": row[4],
            "current_turn": row[5],
            "created_at": row[6],
        }
    finally:
        cursor.close()
        conn.close()


def get_agents(debate_id: str) -> list[dict]:
    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "SELECT id, debate_id, name, role, model_id, system_prompt, turn_order, is_active "
            "FROM agents WHERE debate_id = %s ORDER BY turn_order",
            (debate_id,),
        )
        rows = cursor.fetchall()
        return [
            {
                "id": str(r[0]),
                "debate_id": str(r[1]),
                "name": r[2],
                "role": r[3],
                "model_id": r[4],
                "system_prompt": r[5],
                "turn_order": r[6],
                "is_active": r[7],
            }
            for r in rows
        ]
    finally:
        cursor.close()
        conn.close()


def update_debate_status(debate_id: str, status: str) -> None:
    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "UPDATE debates SET status = %s WHERE id = %s",
            (status, debate_id),
        )
        conn.commit()
    finally:
        cursor.close()
        conn.close()


def increment_turn(debate_id: str) -> None:
    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "UPDATE debates SET current_turn = current_turn + 1 WHERE id = %s",
            (debate_id,),
        )
        conn.commit()
    finally:
        cursor.close()
        conn.close()


def log_event(
    debate_id: str,
    event_type: str,
    content: Optional[str] = None,
    agent_id: Optional[str] = None,
    turn_number: Optional[int] = None,
    token_count: Optional[int] = None,
    metadata: Optional[dict] = None,
) -> None:
    conn = get_connection()
    cursor = conn.cursor()
    try:
        event_id = str(uuid.uuid4())
        cursor.execute(
            """
            INSERT INTO debate_events
              (id, debate_id, event_type, agent_id, content, turn_number, token_count, metadata)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                event_id,
                debate_id,
                event_type,
                agent_id,
                content,
                turn_number,
                token_count,
                json.dumps(metadata or {}),
            ),
        )
        conn.commit()
    finally:
        cursor.close()
        conn.close()


def get_recent_messages(debate_id: str, limit: int = 6) -> list[dict]:
    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            SELECT e.agent_id, e.content, e.turn_number, a.name, a.role
            FROM debate_events e
            LEFT JOIN agents a ON e.agent_id = a.id
            WHERE e.debate_id = %s AND e.event_type = 'agent_message'
            ORDER BY e.created_at DESC
            LIMIT %s
            """,
            (debate_id, limit),
        )
        rows = cursor.fetchall()
        return [
            {
                "agent_id": str(r[0]) if r[0] else None,
                "content": r[1],
                "turn_number": r[2],
                "agent_name": r[3],
                "agent_role": r[4],
            }
            for r in reversed(rows)
        ]
    finally:
        cursor.close()
        conn.close()
