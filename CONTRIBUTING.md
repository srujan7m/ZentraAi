# Contributing to ZentraAi

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 18+ |
| pnpm | 9+ |
| Python | 3.11+ |
| Docker | Latest |

## Setup

```bash
# Fork and clone
git clone https://github.com/YOUR_USERNAME/zentraai.git
cd zentraai

# Install and start
pnpm setup
node scripts/setup-env.js
pnpm docker
```

## Development

### Project Structure

- `apps/web/` - Next.js frontend
- `apps/backend/` - FastAPI backend

### Commands

```bash
pnpm dev          # Start all services
pnpm test         # Run tests
pnpm lint         # Lint code
pnpm health       # Check health
```

## Pull Requests

1. Create feature branch: `git checkout -b feature/my-feature`
2. Make changes and test
3. Run `pnpm test && pnpm lint`
4. Commit: `git commit -m 'feat: add feature'`
5. Push and open PR

### Commit Convention

```
feat: add new feature
fix: bug fix
docs: documentation
refactor: code refactor
test: add tests
```

## Code Style

**TypeScript (Frontend)**
- Use TypeScript for all code
- Functional components with hooks
- Named exports preferred

**Python (Backend)**
- Follow PEP 8
- Use type hints
- Write docstrings

---

Thank you for contributing! 🙏
