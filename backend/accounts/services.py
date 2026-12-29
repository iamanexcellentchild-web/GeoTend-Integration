import logging
import secrets

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from .models import EmailCode

logger = logging.getLogger(__name__)

SUBJECTS = {
    EmailCode.Purpose.VERIFY: 'Your GeoTend verification code',
    EmailCode.Purpose.RESET: 'Reset your GeoTend password',
}


def send_code(user, purpose):
    """Email a fresh code. Returns False if one was sent too recently or the
    mail server failed; the caller decides what to tell the user."""
    previous = EmailCode.objects.filter(user=user, purpose=purpose).first()
    if previous and timezone.now() - previous.sent_at < settings.EMAIL_CODE_RESEND_WAIT:
        return False

    code = f'{secrets.randbelow(1_000_000):06d}'
    EmailCode.objects.update_or_create(
        user=user,
        purpose=purpose,
        defaults={
            'code_hash': EmailCode.hash_code(user.pk, purpose, code),
            'attempts': 0,
            'sent_at': timezone.now(),
        },
    )
    minutes = int(settings.EMAIL_CODE_TTL.total_seconds() // 60)
    try:
        send_mail(
            subject=SUBJECTS[purpose],
            message=(
                f'Your code is {code}. It expires in {minutes} minutes.\n\n'
                'If you did not ask for this, ignore this email and do not share the code.'
            ),
            from_email=None,
            recipient_list=[user.email],
        )
    except OSError:  # smtplib errors are OSErrors too
        logger.exception('Could not send a %s email to user %s', purpose, user.pk)
        EmailCode.objects.filter(user=user, purpose=purpose).delete()
        return False
    return True


def use_code(user, purpose, code):
    """Check a code and, if it is right, make sure it cannot be used again."""
    stored = EmailCode.objects.filter(user=user, purpose=purpose).first()
    if stored is None or not stored.matches(code):
        return False
    deleted, _ = EmailCode.objects.filter(pk=stored.pk, code_hash=stored.code_hash).delete()
    return bool(deleted)


def end_all_logins(user):
    """Blacklist every refresh token this user still has."""
    BlacklistedToken.objects.bulk_create(
        [BlacklistedToken(token=token) for token in OutstandingToken.objects.filter(user=user, blacklistedtoken=None)],
        ignore_conflicts=True,
    )
