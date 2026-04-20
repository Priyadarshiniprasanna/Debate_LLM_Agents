# Council of LLMs — Phase 0: Foundation Setup
> **Goal:** Everything boots. Nothing crashes.
> **Gate:** `curl http://localhost:8000/health` returns `{"status":"ok"}` and React loads at `localhost:5173` with no console errors.

---

## Prerequisites

Before starting, ensure you have these installed:
- [Node.js 20+](https://nodejs.org/)
- [Python 3.11+](https://www.python.org/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- [Git](https://git-scm.com/)

---

## Step 1 — Create Monorepo Structure

Open a terminal in the folder where you want the project, then run:

```bash
mkdir council-of-llms
cd council-of-llms
mkdir frontend backend
git init
```

Create a root `.gitignore`:

```bash
cat > .gitignore << 'EOF'
# Python
backend/venv/
backend/__pycache__/
backend/.env
**/__pycache__/
*.pyc

# Node
frontend/node_modules/
frontend/dist/
frontend/.env.local

# Docker
*.log

# OS
.DS_Store
Thumbs.db
EOF
```

---

## Step 2 — Create Docker Compose

In the **project root** (`council-of-llms/`), create `docker-compose.yml`:

```yaml
version: "3.9"

services:
  postgres:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_USER: council
      POSTGRES_PASSWORD: council
      POSTGRES_DB: council
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U council"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 5

volumes:
  postgres_data:
```

Start the containers:

```bash
docker compose up -d
```

Verify both are running:

```bash
docker compose ps
# Both postgres and redis should show status: healthy (may take 30 seconds)
```

---

## Step 3 — Set Up Python Backend

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate it (Mac/Linux)
source venv/bin/activate

# Activate it (Windows)
# venv\Scripts\activate

# Install dependencies
pip install fastapi "uvicorn[standard]" pydantic python-dotenv psycopg2-binary redis langchain-community langgraph openai httpx celery
```

Create `backend/pyproject.toml` to track dependencies:

```toml
[project]
name = "council-of-llms-backend"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = [
    "fastapi",
    "uvicorn[standard]",
    "pydantic>=2.0",
    "python-dotenv",
    "psycopg2-binary",
    "redis",
    "langgraph",
    "openai",
    "httpx",
    "celery",
]
```

Create `backend/.env`:

```env
OPENROUTER_API_KEY=sk-or-v1-your-key-here
DATABASE_URL=postgresql://council:council@localhost:5432/council
REDIS_URL=redis://localhost:6379
JWT_SECRET=replace-with-a-random-256-bit-string-here
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
ENVIRONMENT=development
LOG_LEVEL=INFO
MAX_AGENTS_PER_DEBATE=5
DEFAULT_MAX_TURNS=20
```

> ⚠️ **Replace `OPENROUTER_API_KEY`** with your real key from [openrouter.ai](https://openrouter.ai)

---

## Step 4 — Create FastAPI App Skeleton

Create the folder structure:

```bash
# From inside backend/
mkdir -p app/api app/services app/orchestration app/gateway app/memory app/models app/db app/redis
touch app/__init__.py
touch app/api/__init__.py
touch app/services/__init__.py
touch app/models/__init__.py
touch app/db/__init__.py
```

Create `backend/app/main.py`:

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="Council of LLMs",
    description="Multi-agent AI debate platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {"status": "ok", "version": "1.0.0"}
```

Create `backend/app/db/connection.py`:

```python
import os
import psycopg2
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")


def get_connection():
    return psycopg2.connect(DATABASE_URL)


def test_connection():
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT 1")
        cursor.close()
        conn.close()
        return True
    except Exception as e:
        print(f"Database connection failed: {e}")
        return False
```

Create the database schema file `backend/app/db/schema.sql`:

```sql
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
```

Create `backend/app/db/init_db.py` to run the schema:

```python
import os
import psycopg2
from dotenv import load_dotenv

load_dotenv()


def init_database():
    DATABASE_URL = os.getenv("DATABASE_URL")
    schema_path = os.path.join(os.path.dirname(__file__), "schema.sql")

    with open(schema_path, "r") as f:
        schema_sql = f.read()

    conn = psycopg2.connect(DATABASE_URL)
    cursor = conn.cursor()

    try:
        cursor.execute(schema_sql)
        conn.commit()
        print("✅ Database schema initialised successfully")
    except Exception as e:
        conn.rollback()
        print(f"❌ Schema initialisation failed: {e}")
        raise
    finally:
        cursor.close()
        conn.close()


if __name__ == "__main__":
    init_database()
```

Run the database initialisation:

```bash
# From backend/ with venv activated
python -m app.db.init_db
```

---

## Step 5 — Set Up React Frontend

```bash
# From project root
cd ../frontend

# Scaffold Vite + React + TypeScript
npm create vite@latest . -- --template react-ts

# Install core dependencies
npm install

# Install UI and state libraries
npm install tailwindcss @tailwindcss/vite
npm install zustand axios lucide-react
npm install framer-motion

# Install shadcn/ui
npx shadcn@latest init
```

When `shadcn init` asks:
- Style: **Default**
- Base color: **Slate**
- CSS variables: **Yes**

Update `frontend/vite.config.ts`:

```typescript
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:8000",
      "/ws": {
        target: "ws://localhost:8000",
        ws: true,
      },
    },
  },
});
```

Create `frontend/.env.local`:

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_WS_BASE_URL=ws://localhost:8000
VITE_ENVIRONMENT=development
```

Create the folder structure:

```bash
mkdir -p src/components src/features/debate src/features/agents src/features/personas
mkdir -p src/store src/hooks src/services src/types src/lib src/pages
```

Replace `frontend/src/App.tsx` with a basic health check page:

```tsx
import { useEffect, useState } from "react";
import axios from "axios";

function App() {
  const [status, setStatus] = useState<string>("checking...");

  useEffect(() => {
    axios
      .get("/api/health")
      .then((res) => setStatus(res.data.status))
      .catch(() => setStatus("❌ backend unreachable"));
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold tracking-tight">Council of LLMs</h1>
        <p className="text-slate-400 text-lg">Multi-Agent Debate Platform</p>
        <div className="mt-8 p-4 bg-slate-900 rounded-lg border border-slate-800">
          <p className="text-sm text-slate-500">Backend status</p>
          <p className="text-xl font-mono mt-1">
            {status === "ok" ? "✅ connected" : status}
          </p>
        </div>
        <p className="text-slate-600 text-sm">Phase 0 — Foundation</p>
      </div>
    </div>
  );
}

export default App;
```

---

## Step 6 — Run Everything

Open **three terminal tabs**:

**Tab 1 — Backend:**
```bash
cd backend
source venv/bin/activate   # Windows: venv\Scripts\activate
uvicorn app.main:app --reload --port 8000
```

**Tab 2 — Frontend:**
```bash
cd frontend
npm run dev
```

**Tab 3 — Gate Tests:**
```bash
# Test 1: Health check
curl http://localhost:8000/health
# Expected output: {"status":"ok","version":"1.0.0"}

# Test 2: Docker containers up
docker compose ps
# Both postgres and redis should show as healthy

# Test 3: API docs accessible
open http://localhost:8000/docs   # Mac
# or visit http://localhost:8000/docs in browser
```

Then open **http://localhost:5173** — you should see:
- Dark background with "Council of LLMs" heading
- Backend status showing **✅ connected**

---

## ✅ Phase 0 Gate — Checklist

- [ ] `curl http://localhost:8000/health` returns `{"status":"ok","version":"1.0.0"}`
- [ ] React loads at `http://localhost:5173` with no red console errors
- [ ] Frontend shows **✅ connected** (confirms frontend ↔ backend communication)
- [ ] `docker compose ps` shows both `postgres` and `redis` as healthy
- [ ] Database schema applied — tables visible in Postgres

---

## Troubleshooting

**Docker containers not starting:**
```bash
docker compose down -v
docker compose up -d
```

**Python venv not found:**
```bash
# Make sure you're inside backend/ folder
which python   # should show path inside venv/
```

**CORS error in browser console:**
- Confirm `uvicorn` is running on port `8000`
- Confirm Vite proxy in `vite.config.ts` is correctly set

**Database connection refused:**
- Wait 30 seconds for the Postgres container to fully start
- Check `docker compose logs postgres` for errors

---

## What's Next — Phase 1

Once all gates pass, you're ready for **Phase 1: Core Debate Loop** — two agents debating in real time, with token streaming in the browser.

Phase 1 will add:
- `POST /api/debates` endpoint
- LangGraph two-agent round-robin graph
- OpenRouter `ModelGateway` with SSE streaming
- `DebateFeed` React component with live token rendering
- `AgentCard` components that pulse when speaking
