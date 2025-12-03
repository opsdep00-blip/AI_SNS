# Django settings for anonymous posting support

import json
import os
from pathlib import Path

import environ

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env()
env_file = BASE_DIR / '.env'
if env_file.exists():
    env.read_env(env_file)

SECRET_KEY = env('SECRET_KEY', default='django-insecure-development-key-change-in-production')

DEBUG = env.bool('DEBUG', default=True)

ALLOWED_HOSTS = ['localhost', '127.0.0.1', 'backend']

# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'whitenoise.runserver_nostatic',
    'django.contrib.staticfiles',
    'rest_framework',
    'rest_framework.authtoken',
    'corsheaders',
    'storages',
    'posts',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'sns_backend.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'sns_backend.wsgi.application'

# Database
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
    }
}

# REST Framework configuration
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework.authentication.TokenAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.AllowAny',  # Allow anonymous access by default
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
}

# CORS settings
_default_cors_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

CORS_ALLOWED_ORIGINS = list(
    dict.fromkeys(_default_cors_origins + env.list("CORS_ALLOWED_ORIGINS", default=[]))
)

if env.bool("CORS_ALLOW_ALL_ORIGINS", default=False):
    CORS_ALLOW_ALL_ORIGINS = True
    CORS_ALLOWED_ORIGINS = []

CORS_ALLOWED_ORIGIN_REGEXES = env.list("CORS_ALLOWED_ORIGIN_REGEXES", default=[])

CORS_ALLOW_CREDENTIALS = True

# Internationalization
LANGUAGE_CODE = 'ja'
TIME_ZONE = 'Asia/Tokyo'
USE_I18N = True
USE_TZ = True

# Static files
STATIC_URL = '/static/'
STATIC_ROOT = os.path.join(BASE_DIR, 'static')

# Media files
MEDIA_URL = env('MEDIA_URL', default='/media/')
MEDIA_ROOT = os.path.join(BASE_DIR, 'media')
DEFAULT_FILE_STORAGE = 'django.core.files.storage.FileSystemStorage'

# Default primary key field type
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

GOOGLE_CLIENT_ID = env('GOOGLE_CLIENT_ID', default='')
GOOGLE_CLIENT_SECRET = env('GOOGLE_CLIENT_SECRET', default='')

# Post image resize settings
POST_IMAGE_MAX_WIDTH = env.int('POST_IMAGE_MAX_WIDTH', default=1280)
POST_IMAGE_MAX_HEIGHT = env.int('POST_IMAGE_MAX_HEIGHT', default=1280)
GS_BUCKET_NAME = env('GS_BUCKET_NAME', default='')
GS_FILE_OVERWRITE = env.bool('GS_FILE_OVERWRITE', default=False)
GS_DEFAULT_ACL = None  # 推奨: ACL 無効化
GS_LOCATION = env('GS_LOCATION', default='')
GS_MEDIA_URL = env('GS_MEDIA_URL', default='')
GCP_PROJECT_ID = env('GCP_PROJECT_ID', default=None)
USE_FIRESTORE_MEDIA_METADATA = env.bool('USE_FIRESTORE_MEDIA_METADATA', default=False)
FIRESTORE_MEDIA_COLLECTION = env('FIRESTORE_MEDIA_COLLECTION', default='mediaFiles')
credentials_path = env('GOOGLE_APPLICATION_CREDENTIALS', default='')
credentials_json = env('GCS_SERVICE_ACCOUNT_JSON', default='')

if GS_BUCKET_NAME:
    DEFAULT_FILE_STORAGE = 'storages.backends.gcloud.GoogleCloudStorage'
    MEDIA_ROOT = None
    if GS_MEDIA_URL:
        MEDIA_URL = GS_MEDIA_URL
    else:
        base_url = env('GS_CUSTOM_ENDPOINT', default='')
        if base_url:
            MEDIA_URL = base_url.rstrip('/') + '/'
        else:
            MEDIA_URL = f"https://storage.googleapis.com/{GS_BUCKET_NAME}/"

    if credentials_json:
        from google.oauth2 import service_account

        GS_CREDENTIALS = service_account.Credentials.from_service_account_info(json.loads(credentials_json))
    elif credentials_path:
        from google.oauth2 import service_account

        GS_CREDENTIALS = service_account.Credentials.from_service_account_file(credentials_path)