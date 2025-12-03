FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Install system dependencies required for Pillow and PostgreSQL client libraries
RUN apt-get update && apt-get install -y \
    build-essential \
    libpq-dev \
    libjpeg-dev \
    zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy project files
COPY . .

# Use production settings by default
ENV DJANGO_SETTINGS_MODULE=sns_backend.settings_production

# Collect static files during build
RUN python manage.py collectstatic --noinput

# Expose the port Cloud Run expects
EXPOSE 8080

# Start the application with Gunicorn
CMD ["gunicorn", "sns_backend.wsgi:application", "--bind", "0.0.0.0:8080", "--workers", "3"]
