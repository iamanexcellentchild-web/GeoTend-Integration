"""Production. Refuses to start if a required secret is missing."""

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401,F403
from .base import STORAGES, env_bool, env_list, os


def require(name):
    value = os.environ.get(name, '').strip()
    if not value:
        raise ImproperlyConfigured(f'Set the {name} environment variable before starting in production.')
    return value


DEBUG = False
SECRET_KEY = require('SECRET_KEY')
QR_SIGNING_KEY = require('QR_SIGNING_KEY')
require('DATABASE_URL')
if SECRET_KEY == QR_SIGNING_KEY:
    raise ImproperlyConfigured('SECRET_KEY and QR_SIGNING_KEY must be different.')
if SECRET_KEY.startswith('django-insecure-') or len(SECRET_KEY) < 40:
    raise ImproperlyConfigured('SECRET_KEY must be a new random value of at least 40 characters.')

# Render sets RENDER_EXTERNAL_HOSTNAME for us.
ALLOWED_HOSTS = env_list('ALLOWED_HOSTS') + env_list('RENDER_EXTERNAL_HOSTNAME')
if not ALLOWED_HOSTS:
    raise ImproperlyConfigured('Set ALLOWED_HOSTS to the site domain.')
CSRF_TRUSTED_ORIGINS = [f'https://{host}' for host in ALLOWED_HOSTS]

SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SECURE_SSL_REDIRECT = env_bool('SECURE_SSL_REDIRECT', True)
SECURE_REDIRECT_EXEMPT = [r'^api/health/$']  # Render checks this over plain http
SECURE_HSTS_SECONDS = int(os.environ.get('SECURE_HSTS_SECONDS', 60 * 60 * 24 * 30))
# The preload and subdomain options are for whoever owns the parent domain,
# which is not us on onrender.com.
SILENCED_SYSTEM_CHECKS = ['security.W005', 'security.W021']
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True

STORAGES['staticfiles'] = {'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage'}

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {'console': {'class': 'logging.StreamHandler'}},
    'root': {'handlers': ['console'], 'level': 'INFO'},
}
