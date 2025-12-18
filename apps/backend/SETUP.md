# Setup Guide - AI Teaching Assistant System

Complete step-by-step guide to set up and run the AI Teaching Assistant application.

---

## Prerequisites

Before you begin, ensure you have:

1. **Python 3.11 or higher** installed
   ```bash
   python --version  # Should show 3.11+
   ```

2. **Git** (to clone the repository if needed)

3. **Google Gemini API Key(s)**
   - Get your free API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
   - For production: Create multiple API keys for rotation

4. **Firebase Project** (for storage)
   - Create a project at [Firebase Console](https://console.firebase.google.com/)
   - Download service account credentials JSON

5. **Optional**: Docker Desktop (for Redis and ChromaDB)

---

## Step 1: Clone or Download the Project

```bash
cd "C:\Users\YourName\Projects"
# If you have the project, just navigate to it
cd "Teaching assistant"
```

---

## Step 2: Create Virtual Environment

**Windows:**
```bash
python -m venv venv
venv\Scripts\activate
```

**Linux/Mac:**
```bash
python -m venv venv
source venv/bin/activate
```

You should see `(venv)` in your terminal prompt.

---

## Step 3: Install Dependencies

Choose one of the following methods:

**Method 1: Using requirements.txt (Recommended)**
```bash
pip install -r requirements.txt
```

**Method 2: Using pyproject.toml**
```bash
pip install -e .
```

**Method 3: With development tools**
```bash
pip install -e ".[dev]"
```

---

## Step 4: Configure Environment Variables

1. **Copy the example environment file:**
   ```bash
   # Windows
   copy .env.example .env
   
   # Linux/Mac
   cp .env.example .env
   ```

2. **Edit `.env` file** with your credentials:

   ```env
   # Required: Gemini API Keys (comma-separated for rotation)
   GEMINI_API_KEY=your-key-1,your-key-2,your-key-3
   
   # Required: Firebase Configuration
   FIREBASE_PROJECT_ID=your-project-id
   FIREBASE_CREDENTIALS_PATH=firebase-credentials.json
   
   # Optional: YouTube Data API (improves video search)
   YOUTUBE_API_KEY=your-youtube-api-key
   
   # Production Security (change these for production!)
   API_KEY_SECRET=your-secret-key-for-api-auth
   BADGE_SIGNING_SECRET=your-secret-for-badge-signing
   
   # Optional: Local LLM (if using Ollama)
   LOCAL_LLM_ENABLED=False
   LOCAL_LLM_ENDPOINT=http://localhost:11434/api/generate
   LOCAL_LLM_MODEL=llama2
   
   # Optional: External Services
   REDIS_URL=redis://localhost:6379
   CHROMA_URL=http://localhost:8000
   
   # System Settings
   ENV=development
   DEBUG=True
   LOG_LEVEL=INFO
   ```

---

## Step 5: Set Up Firebase

1. **Download Firebase Credentials:**
   - Go to Firebase Console → Project Settings → Service Accounts
   - Click "Generate New Private Key"
   - Save the JSON file as `firebase-credentials.json` in the project root

2. **Initialize Firebase (Optional):**
   ```bash
   firebase login
   firebase init
   ```
   Select:
   - Firestore
   - Storage (if needed)

---

## Step 6: Start External Services (Optional)

If you want to use Redis caching and ChromaDB vector storage:

```bash
docker-compose up -d
```

This starts:
- Redis on `localhost:6379`
- ChromaDB on `localhost:8000`

**Check services:**
```bash
docker-compose ps
```

---

## Step 7: Run the Application

**Development Mode** (with auto-reload):
```bash
python -m uvicorn services.gateway.main:app --reload --port 8000
```

**Production Mode:**
```bash
python -m uvicorn services.gateway.main:app --host 0.0.0.0 --port 8000 --workers 4
```

---

## Step 8: Access the Application

Open your browser and navigate to:

- **Web UI**: http://localhost:8000
- **API Documentation**: http://localhost:8000/docs
- **Alternative API Docs**: http://localhost:8000/redoc
- **Health Check**: http://localhost:8000/v1/agents/health

---

## Step 9: Test the Setup

### Test 1: Health Check
```bash
curl http://localhost:8000/v1/agents/health
```

### Test 2: Use the Web UI
1. Go to http://localhost:8000
2. Click on the "Learn" tab
3. Try asking: "Explain Python variables"

### Test 3: YouTube Video Analyzer
1. Click on "Functions" tab
2. Find "YouTube Video Analyzer"
3. Paste a YouTube URL (e.g., `https://youtu.be/dQw4w9WgXcQ`)
4. Click "Analyze"

---

## Troubleshooting

### Issue: "Module not found" errors
**Solution:**
```bash
pip install -r requirements.txt
```

### Issue: "Gemini API quota exceeded"
**Solution:** Add multiple API keys in `.env`:
```env
GEMINI_API_KEY=key1,key2,key3
```

### Issue: "Firebase credentials not found"
**Solution:**
- Ensure `firebase-credentials.json` exists in project root
- Check `FIREBASE_CREDENTIALS_PATH` in `.env`

### Issue: "YouTube transcript fails"
**Solution:**
- This is normal if the video has no captions
- The system will automatically fall back to AI audio analysis
- Wait 30-60 seconds for analysis to complete

### Issue: Port 8000 already in use
**Solution:**
```bash
# Use a different port
python -m uvicorn services.gateway.main:app --reload --port 8080
```

---

## Production Deployment

For production deployment:

1. **Set production environment:**
   ```env
   ENV=production
   DEBUG=False
   ```

2. **Use strong secrets:**
   Generate secure random strings for `API_KEY_SECRET` and `BADGE_SIGNING_SECRET`

3. **Use a reverse proxy:**
   Set up Nginx or Traefik with SSL/TLS

4. **Use production databases:**
   - Managed Redis (AWS ElastiCache, Redis Cloud)
   - Production Firestore with security rules

5. **Enable monitoring:**
   - Set up error tracking (Sentry)
   - Monitor with Prometheus metrics at `/v1/agents/metrics`

---

## Additional Configuration

### Multiple Gemini API Keys

For quota management, use multiple API keys:
```env
GEMINI_API_KEY=AIza...key1,AIza...key2,AIza...key3
```

The system will automatically rotate through keys when one hits quota limits.

### YouTube Features

Optional but recommended for better video search:
```env
YOUTUBE_API_KEY=your-youtube-data-api-key
```

Get it from [Google Cloud Console](https://console.cloud.google.com/) → APIs & Services → YouTube Data API v3

---

## Getting Help

- **API Documentation**: http://localhost:8000/docs
- **Check Logs**: Look at terminal output for detailed error messages
- **Health Endpoint**: http://localhost:8000/v1/agents/health

---

## Next Steps

1. Explore the Web UI features (Learn, Agents, Functions)
2. Try the different AI agents
3. Generate a study plan
4. Analyze YouTube videos
5. Use the Live Chat feature

---

**Need more help?** Check the [README.md](README.md) for feature documentation.
