# Production Deployment
Railway project `backend`, service `6f5e5b63...`, domain https://backend-production-208b90b9.up.railway.app — /health 200, /api/schema 200, /api/docs 200. PostgreSQL SELECT 1 PASS, Redis PING PASS, migrations applied, collectstatic done, gunicorn uses $PORT, DEBUG=False, secret env. Vercel frontend https://mario-pizza-worktime.vercel.app with VITE_API_BASE_URL Railway API; redeployed.
BLOCKED: telegram-bot service (free plan), real prod login via real Telegram client, backup/restore, HTTPS/HSTS/X_FRAME real verification.
