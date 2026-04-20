from typing import Optional


def build_system_prompt(
    name: str,
    role: str,
    topic: str,
    persona: Optional[str] = None,
) -> str:
    """Compile a system prompt for an agent (Phase 1 baseline)."""
    persona_section = f"\nPersonality: {persona}" if persona else ""

    return f"""You are {name}, a {role} participating in a structured debate.

Topic being debated: {topic}
{persona_section}

Rules:
- Stay in character as {name} ({role}) at all times
- Keep your responses focused and under 150 words
- Respond directly to what the previous speaker said
- Make clear, well-reasoned arguments from your role's perspective
- Be direct — no filler phrases like "Great point!" or "I agree that..."
- End your turn clearly so the next speaker can respond

You are one participant in a council of AI agents. Debate thoughtfully."""
