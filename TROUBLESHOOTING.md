# Troubleshooting

## "Failed to generate assessment: fetch failed"

**Cause:** Frontend can't connect to backend.

**Fix:**
1. Ensure backend is running first
2. Check `apps/web/.env.local` has `TEACHING_ASSISTANT_URL=http://localhost:8000`
3. Restart frontend after changing env

## Port Already in Use

```powershell
# Check what's using the port
netstat -ano | findstr :8000
netstat -ano | findstr :3000

# Kill process by PID
taskkill /PID <pid> /F
```

## Docker Issues

**Container won't start:**
```bash
docker compose down -v
docker compose up --build
```

**Redis not connecting:**
```bash
docker compose up -d redis
docker compose exec redis redis-cli ping
```

## Module Not Found

```bash
# Frontend
cd apps/web && pnpm install

# Backend
cd apps/backend && pip install -r requirements.txt
```

## Complete Reset

```bash
# Stop everything
docker compose down -v

# Clear caches
rm -rf apps/web/.next
rm -rf node_modules

# Reinstall
pnpm setup
pnpm docker
```

---

Check terminal logs for detailed errors.
