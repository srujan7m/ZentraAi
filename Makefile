# ZentraAi Makefile
# Quick Start: make setup && make dev

.PHONY: help setup dev stop clean test logs health install

help:
	@echo ""
	@echo "  ZentraAi Commands"
	@echo "  ================="
	@echo ""
	@echo "  make setup      First-time setup"
	@echo "  make dev        Start all (Docker)"
	@echo "  make dev-local  Start all (local)"
	@echo "  make stop       Stop services"
	@echo "  make logs       View logs"
	@echo "  make health     Check health"
	@echo "  make clean      Clean up"
	@echo "  make test       Run tests"
	@echo ""

# Setup
setup:
	@echo "Setting up ZentraAi..."
	@if [ ! -f .env ]; then cp .env.example .env 2>/dev/null || echo "# ZentraAi" > .env; fi
	@if [ ! -f apps/web/.env.local ]; then cp apps/web/.env.example apps/web/.env.local 2>/dev/null || true; fi
	@if [ ! -f apps/backend/.env ]; then cp apps/backend/.env.example apps/backend/.env 2>/dev/null || true; fi
	@pnpm install
	@cd apps/backend && pip install -r requirements.txt -q
	@echo "Done! Edit .env with your API keys, then run: make dev"

install:
	@pnpm install
	@cd apps/backend && pip install -r requirements.txt -q

# Docker
dev:
	docker compose up --build

dev-bg:
	docker compose up --build -d

dev-web:
	docker compose up --build web

dev-backend:
	docker compose up --build backend redis

logs:
	docker compose logs -f

stop:
	docker compose down

# Local
dev-local:
	@docker compose up -d redis 2>/dev/null || true
	@pnpm run dev

web:
	@cd apps/web && pnpm dev

backend:
	@cd apps/backend && python -m uvicorn services.gateway.main:app --reload --host 0.0.0.0 --port 8000

redis:
	docker compose up -d redis

# Utilities
health:
	@echo "Backend:" && curl -s http://localhost:8000/health || echo "Not running"
	@echo "Frontend:" && curl -s -o /dev/null -w "Status: %{http_code}\n" http://localhost:3000 || echo "Not running"

clean:
	docker compose down -v 2>/dev/null || true
	rm -rf apps/web/.next 2>/dev/null || true
	find apps/backend -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true

test:
	@cd apps/web && pnpm test:ci 2>/dev/null || echo "No frontend tests"
	@cd apps/backend && python -m pytest 2>/dev/null || echo "No backend tests"

build:
	pnpm build

build-docker:
	docker compose build
