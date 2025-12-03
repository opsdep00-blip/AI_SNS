# SNS

Anonymous-friendly SNS demo consisting of a Django REST backend and Next.js frontend.

## Local development

```powershell
# backend
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver

# frontend (in a separate shell)
cd ../frontend
npm install
npm run dev
```

## Production deployment

Detailed Cloud Run + Cloud SQL deployment steps and environment variable references are available in `deploy/GCP_DEPLOYMENT.md`.