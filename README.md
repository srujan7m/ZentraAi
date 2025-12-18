# ZentraAi

> AI-Powered Learning Platform

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

ZentraAi is an intelligent learning platform with AI-powered roadmaps, voice interviews, YouTube analysis, and assessments.

---

## Quick Start

### Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Node.js | 18+ | [nodejs.org](https://nodejs.org) |
| pnpm | 9+ | `npm install -g pnpm` |
| Python | 3.11+ | [python.org](https://python.org) |
| Docker | Latest | [docker.com](https://docker.com) |

### Setup

```bash
# Clone and setup
git clone https://github.com/your-org/zentraai.git
cd zentraai
pnpm setup
node scripts/setup-env.js

# Add your API keys
code .env

# Start with Docker (recommended)
pnpm docker
```

**Access:**
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs

---

## Commands

| Command | Description |
|---------|-------------|
| `pnpm setup` | Install all dependencies |
| `pnpm docker` | Start all services with Docker |
| `pnpm docker:stop` | Stop Docker services |
| `pnpm dev` | Start locally (no Docker) |
| `pnpm health` | Check service health |
| `pnpm build` | Build for production |

### Local Development (No Docker)

```bash
# Terminal 1
pnpm dev:backend

# Terminal 2
pnpm dev:web
```

---

## Project Structure

```
zentraai/
├── apps/
│   ├── web/          # Next.js frontend
│   └── backend/      # FastAPI backend
├── docker-compose.yml
├── package.json
└── turbo.json
```

---

## Configuration

Edit `.env` with your API keys:

```env
# Required
GEMINI_API_KEY=your-key-here

# Optional
GROQ_API_KEY=
FIREBASE_PROJECT_ID=
```

---

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines.

---

## License

MIT License - see [LICENSE](./LICENSE)
