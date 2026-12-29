"""Local development and tests. Never use this for a public site."""

import sys

from .base import *  # noqa: F401,F403
from .base import env_list, os

DEBUG = True
SECRET_KEY = os.environ.get('SECRET_KEY') or 'local-development-only-secret-key-not-for-production'
QR_SIGNING_KEY = os.environ.get('QR_SIGNING_KEY') or 'local-development-only-qr-key-not-for-production'

# Temporary HTTPS tunnels for phone testing are added through ALLOWED_HOSTS.
ALLOWED_HOSTS = ['localhost', '127.0.0.1', 'testserver', *env_list('ALLOWED_HOSTS')]

# Browsers refuse Secure cookies over plain http on some local addresses.
REFRESH_COOKIE_SECURE = False

if 'test' in sys.argv:
    # The real password hasher is slow by design; tests create many users.
    PASSWORD_HASHERS = ['django.contrib.auth.hashers.MD5PasswordHasher']
    EMAIL_BACKEND = 'django.core.mail.backends.locmem.EmailBackend'
