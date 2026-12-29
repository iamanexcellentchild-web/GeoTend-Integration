from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone

from courses.models import Course


class SessionQuerySet(models.QuerySet):
    def open(self):
        return self.filter(status=Session.Status.ACTIVE, expires_at__gt=timezone.now())


class Session(models.Model):
    class Status(models.TextChoices):
        ACTIVE = 'active', 'Active'
        ENDED = 'ended', 'Ended'

    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='sessions')
    latitude = models.FloatField()
    longitude = models.FloatField()
    radius_m = models.FloatField(default=50)
    code = models.CharField(max_length=10)
    code_changed_at = models.DateTimeField(default=timezone.now)
    start_time = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    end_time = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ACTIVE)

    objects = SessionQuerySet.as_manager()

    class Meta:
        ordering = ['-start_time']
        constraints = [
            models.UniqueConstraint(
                fields=['code'], condition=models.Q(status='active'), name='unique_active_session_code'
            ),
        ]

    @property
    def is_open(self):
        return self.status == self.Status.ACTIVE and self.expires_at > timezone.now()

    @property
    def code_changes_at(self):
        return self.code_changed_at + timedelta(minutes=settings.SESSION_CODE_MINUTES)

    @property
    def closed_at(self):
        """When check-in stopped, or None while it is still open."""
        return None if self.is_open else (self.end_time or self.expires_at)

    def __str__(self):
        return f'{self.course.code} - {self.start_time.date()}'


class AttendanceRecord(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Not checked in'
        PRESENT = 'present', 'Present'
        FLAGGED = 'flagged', 'Flagged'
        REJECTED = 'rejected', 'Rejected'

    class Method(models.TextChoices):
        QR = 'qr', 'Class code'
        MANUAL = 'manual', 'Marked by lecturer'

    session = models.ForeignKey(Session, on_delete=models.CASCADE, related_name='attendance_records')
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='attendance_records'
    )
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    method = models.CharField(max_length=10, choices=Method.choices, blank=True)
    marked_at = models.DateTimeField(null=True, blank=True)
    # Set when a lecturer decides by hand. The student cannot undo that.
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='+'
    )
    flags = models.JSONField(default=list, blank=True)

    # Latest location the student sent for this session.
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    accuracy_m = models.FloatField(null=True, blank=True)
    distance_m = models.FloatField(null=True, blank=True)
    located_at = models.DateTimeField(null=True, blank=True)
    device_id = models.CharField(max_length=64, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('session', 'student')
        constraints = [
            # One phone checks in one student. Lecturers can still mark others by hand.
            models.UniqueConstraint(
                fields=['session', 'device_id'],
                condition=models.Q(method='qr') & ~models.Q(device_id=''),
                name='one_check_in_per_device',
            ),
        ]

    def __str__(self):
        return f'{self.student} - {self.session} - {self.status}'
