"""Signed, short-lived tokens shown as a QR code on the student's screen."""

from django.conf import settings
from django.core import signing

SALT = 'geotend.attendance.qr'


class InvalidQR(Exception):
    pass


def issue(record):
    return signing.dumps(record.pk, key=settings.QR_SIGNING_KEY, salt=SALT)


def read(token):
    """Return the attendance record id inside a genuine, unexpired token."""
    try:
        return int(
            signing.loads(token, key=settings.QR_SIGNING_KEY, salt=SALT, max_age=settings.QR_TOKEN_TTL_SECONDS)
        )
    except signing.SignatureExpired as error:
        raise InvalidQR('This QR code has expired. Ask the student to show the current one.') from error
    except (signing.BadSignature, ValueError, TypeError) as error:
        raise InvalidQR('This is not a valid GeoTend QR code.') from error
