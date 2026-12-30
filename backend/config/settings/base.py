"""Settings shared by every environment. Secrets come from the environment."""

import os
from datetime import timedelta
from pathlib import Path

import dj_database_url
from csp.constants import NONE, SELF
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
FRONTEND_DIST = BASE_DIR.parent / 'frontend' / 'dist'
load_dotenv(BASE_DIR / '.env')


def env_list(name, default=''):
    return [item.strip() for item in os.environ.get(name, default).split(',') if item.strip()]


def env_bool(name, default=False):
    return os.environ.get(name, str(default)).strip().lower() in {'1', 'true', 'yes', 'on'}


DEBUG = False
ALLOWED_HOSTS = []

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'csp',
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'core',
    'accounts',
    'courses',
    'attendance',
    'communications',
]
AUTH_USER_MODEL = 'accounts.User'
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# The header middleware sits above WhiteNoise so the built frontend gets the
# same security headers as the API.
MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'csp.middleware.CSPMiddleware',
    'core.middleware.PermissionsPolicyMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    # A full class list is far smaller compressed, which matters on phone data.
    'django.middleware.gzip.GZipMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'
WSGI_APPLICATION = 'config.wsgi.application'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

DATABASES = {
    'default': dj_database_url.config(
        default=f"sqlite:///{(BASE_DIR / 'db.sqlite3').as_posix()}",
        conn_max_age=60,
    )
}

# Rate limits must be shared by every worker process, so they live in the
# database. Run `manage.py createcachetable` once per database.
CACHES = {
    'default': {
        'BACKEND': 'django.core.cache.backends.db.DatabaseCache',
        'LOCATION': 'geotend_cache',
    }
}

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'Africa/Lagos'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
if FRONTEND_DIST.is_dir():
    WHITENOISE_ROOT = FRONTEND_DIST

# Uploaded files are private. They are only served through the authenticated
# download view, so there is deliberately no MEDIA_URL route.
MEDIA_ROOT = BASE_DIR / 'media'
MATERIAL_MAX_BYTES = 20 * 1024 * 1024
STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
}
if os.environ.get('S3_BUCKET'):
    STORAGES['default'] = {
        'BACKEND': 'storages.backends.s3.S3Storage',
        'OPTIONS': {
            'bucket_name': os.environ['S3_BUCKET'],
            'endpoint_url': os.environ.get('S3_ENDPOINT_URL') or None,
            'region_name': os.environ.get('S3_REGION') or None,
            'access_key': os.environ.get('S3_ACCESS_KEY'),
            'secret_key': os.environ.get('S3_SECRET_KEY'),
            'default_acl': None,
            'querystring_auth': True,
        },
    }

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    # Views are private unless they say otherwise.
    'DEFAULT_PERMISSION_CLASSES': ('rest_framework.permissions.IsAuthenticated',),
    'DEFAULT_RENDERER_CLASSES': ('rest_framework.renderers.JSONRenderer',),
    # A whole class can share one campus IP address, so address limits are
    # generous and the tight limits are per account or per email.
    'DEFAULT_THROTTLE_RATES': {
        'auth_ip': '300/min',
        'login_email': '10/min',
        'code_email': '10/min',
        'mail_email': '10/hour',
        'enrol': '20/min',
        'join': '20/min',
        'map_link': '20/min',
        'upload': '30/hour',
    },
    'NUM_PROXIES': int(os.environ['NUM_PROXIES']) if os.environ.get('NUM_PROXIES') else None,
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=15),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    # A password change invalidates access tokens that are already out.
    'CHECK_REVOKE_TOKEN': True,
}
# How long a used refresh token can be retried if its reply never arrived.
REFRESH_GRACE_SECONDS = 60
REFRESH_COOKIE_NAME = 'geotend_refresh'
REFRESH_COOKIE_PATH = '/api/auth/'
REFRESH_COOKIE_SECURE = True

# Accounts
ALLOWED_EMAIL_DOMAINS = [
    domain.lower() for domain in env_list('ALLOWED_EMAIL_DOMAINS', 'unilag.edu.ng,live.unilag.edu.ng')
]
EMAIL_CODE_TTL = timedelta(minutes=15)
EMAIL_CODE_MAX_ATTEMPTS = 5
EMAIL_CODE_RESEND_WAIT = timedelta(seconds=60)

# Attendance
SESSION_CODE_MINUTES = 30
LOCATION_KEEP_DAYS = 30  # the privacy page tells students this number
SESSION_MIN_RADIUS_M = 20
SESSION_MAX_RADIUS_M = 300
SESSION_MAX_MINUTES = 240
MAX_ACCURACY_M = 100
GPS_ALLOWANCE_M = 50  # the most a weak GPS reading can count in a student's favour
MAX_TRAVEL_KMH = 150

# Real SMTP when credentials are present, otherwise print mail to the terminal.
EMAIL_HOST_USER = os.environ.get('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.environ.get('EMAIL_HOST_PASSWORD', '')
EMAIL_TIMEOUT = 10
if EMAIL_HOST_USER and EMAIL_HOST_PASSWORD:
    EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
    EMAIL_HOST = os.environ.get('EMAIL_HOST', 'smtp.gmail.com')
    EMAIL_PORT = int(os.environ.get('EMAIL_PORT', '587'))
    EMAIL_USE_TLS = env_bool('EMAIL_USE_TLS', True)
    DEFAULT_FROM_EMAIL = os.environ.get('DEFAULT_FROM_EMAIL') or f'GeoTend <{EMAIL_HOST_USER}>'
else:
    EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
    DEFAULT_FROM_EMAIL = 'GeoTend <no-reply@geotend.local>'

# Browser protections
X_FRAME_OPTIONS = 'DENY'
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = 'same-origin'
CONTENT_SECURITY_POLICY = {
    'DIRECTIVES': {
        'default-src': [SELF],
        'script-src': [SELF],
        'style-src': [SELF, "'unsafe-inline'"],
        'img-src': [SELF, 'data:', 'blob:', 'https://tile.openstreetmap.org'],  # the class map
        'media-src': [SELF, 'blob:'],
        'worker-src': [SELF, 'blob:'],
        'connect-src': [SELF, 'https://nominatim.openstreetmap.org'],  # finds typed addresses
        'object-src': [NONE],
        'base-uri': [SELF],
        'form-action': [SELF],
        'frame-ancestors': [NONE],
    },
}
