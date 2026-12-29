from django.conf import settings
from django.contrib.auth.models import AbstractUser, UserManager
from django.db import models
from django.db.models import F
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac


class GeoTendUserManager(UserManager):
    def create_superuser(self, username, email=None, password=None, **extra_fields):
        extra_fields.setdefault('role', 'admin')
        extra_fields.setdefault('is_email_verified', True)
        return super().create_superuser(username, email, password, **extra_fields)


class User(AbstractUser):
    class Role(models.TextChoices):
        STUDENT = 'student', 'Student'
        TEACHER = 'teacher', 'Teacher'
        ADMIN = 'admin', 'Admin'

    class TeacherStatus(models.TextChoices):
        NONE = 'none', 'Not a teacher'
        PENDING = 'pending', 'Waiting for approval'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.STUDENT)
    teacher_status = models.CharField(
        max_length=10, choices=TeacherStatus.choices, default=TeacherStatus.NONE
    )
    matric_or_staff_id = models.CharField(max_length=30, unique=True, null=True, blank=True)
    department = models.CharField(max_length=100, blank=True)
    is_email_verified = models.BooleanField(default=False)

    objects = GeoTendUserManager()

    def save(self, *args, **kwargs):
        self.email = (self.email or '').strip().lower()
        self.matric_or_staff_id = (self.matric_or_staff_id or '').strip().upper() or None
        super().save(*args, **kwargs)

    @property
    def is_approved_teacher(self):
        return (
            self.role == self.Role.TEACHER
            and self.teacher_status == self.TeacherStatus.APPROVED
            and self.is_email_verified
        )

    @property
    def profile_complete(self):
        """Students need all three before they can be on a class list."""
        return bool(self.first_name and self.matric_or_staff_id and self.department)

    @property
    def display_name(self):
        return self.get_full_name() or self.email

    def __str__(self):
        return f'{self.email} ({self.role})'


class EmailCode(models.Model):
    """A short-lived code sent by email. Only a keyed hash is stored."""

    class Purpose(models.TextChoices):
        VERIFY = 'verify', 'Verify email'
        RESET = 'reset', 'Reset password'

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='email_codes')
    purpose = models.CharField(max_length=10, choices=Purpose.choices)
    code_hash = models.CharField(max_length=64)
    attempts = models.PositiveSmallIntegerField(default=0)
    sent_at = models.DateTimeField(default=timezone.now)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['user', 'purpose'], name='one_email_code_per_purpose'),
        ]

    @staticmethod
    def hash_code(user_id, purpose, code):
        return salted_hmac('accounts.EmailCode', f'{user_id}:{purpose}:{code}', algorithm='sha256').hexdigest()

    def matches(self, code):
        """Check a guess. The attempt is counted first, in one atomic update,
        so parallel guesses cannot get past the limit."""
        counted = EmailCode.objects.filter(
            pk=self.pk,
            code_hash=self.code_hash,
            attempts__lt=settings.EMAIL_CODE_MAX_ATTEMPTS,
            sent_at__gt=timezone.now() - settings.EMAIL_CODE_TTL,
        ).update(attempts=F('attempts') + 1)
        return bool(counted) and constant_time_compare(
            self.code_hash, self.hash_code(self.user_id, self.purpose, code)
        )
