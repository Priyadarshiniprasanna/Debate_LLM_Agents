-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Debates table
CREATE TABLE IF NOT EXISTS debates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    topic TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'running', 'paused', 'ended')),
    max_turns INTEGER NOT NULL DEFAULT 20,
    current_turn INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    summary TEXT
);

-- Agents table
CREATE TABLE IF NOT EXISTS agents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    debate_id UUID NOT NULL REFERENCES debates(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(100) NOT NULL,
    model_id VARCHAR(100) NOT NULL,
    system_prompt TEXT NOT NULL,
    turn_order INTEGER NOT NULL,
    traits JSONB DEFAULT '{}',
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- Debate events ledger (immutable)
CREATE TABLE IF NOT EXISTS debate_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    debate_id UUID NOT NULL REFERENCES debates(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL,
    agent_id UUID REFERENCES agents(id),
    content TEXT,
    turn_number INTEGER,
    token_count INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'
);

-- Semantic memory chunks (pgvector)
CREATE TABLE IF NOT EXISTS memory_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    debate_id UUID NOT NULL REFERENCES debates(id) ON DELETE CASCADE,
    agent_id UUID REFERENCES agents(id),
    content TEXT NOT NULL,
    embedding vector(1536),
    chunk_type VARCHAR(20) DEFAULT 'message'
        CHECK (chunk_type IN ('message', 'summary', 'key_point')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Personas table (reusable templates)
CREATE TABLE IF NOT EXISTS personas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    role_title VARCHAR(100),
    traits JSONB DEFAULT '{}',
    base_prompt TEXT,
    source VARCHAR(20) DEFAULT 'custom'
        CHECK (source IN ('preset', 'custom')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_agents_debate_id ON agents(debate_id);
CREATE INDEX IF NOT EXISTS idx_events_debate_id ON debate_events(debate_id);
CREATE INDEX IF NOT EXISTS idx_events_created_at ON debate_events(created_at);
CREATE INDEX IF NOT EXISTS idx_memory_debate_id ON memory_chunks(debate_id);
