"""The attendance rules. Views call these and only deal with HTTP."""

from datetime import timedelta

from django.db import IntegrityError, transaction
from django.utils import timezone

from core import audit
from core.codes import random_code
from courses.models import Course, Enrollment

from ..models import AttendanceRecord, Session
from . import qr, risk
from .geofence import haversine_distance

Status = AttendanceRecord.Status


class CheckInError(Exception):
    """A refusal that is safe to show to the user."""

    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def start_session(course, *, latitude, longitude, radius_m, duration_minutes):
    for _ in range(5):
        try:
            with transaction.atomic():
                # Lock the course so two clicks cannot open two sessions.
                Course.objects.select_for_update().get(pk=course.pk)
                if course.sessions.open().exists():
                    raise CheckInError('This course already has an open session. End it first.', 409)
                return Session.objects.create(
                    course=course,
                    latitude=latitude,
                    longitude=longitude,
                    radius_m=radius_m,
                    code=random_code(6),
                    expires_at=timezone.now() + timedelta(minutes=duration_minutes),
                )
        except IntegrityError:
            continue  # that join code is in use, try another
    raise CheckInError('Could not create a join code. Try again.', 503)


def end_session(session):
    if session.status == Session.Status.ACTIVE:
        session.end_time = min(timezone.now(), session.expires_at)
        session.status = Session.Status.ENDED
        session.save(update_fields=['status', 'end_time'])
    return session


def verify_location(session, student, *, latitude, longitude, accuracy, device_id):
    """Check a student's position and return their record, ready for a QR code.

    A failed check is saved before the error is raised, so the lecturer sees
    the rejected attempt.
    """
    _require_open(session)
    _require_enrolled(session, student)
    distance = haversine_distance(latitude, longitude, session.latitude, session.longitude)
    inside = distance <= session.radius_m

    with transaction.atomic():
        AttendanceRecord.objects.get_or_create(session=session, student=student)
        record = AttendanceRecord.objects.select_for_update().get(session=session, student=student)
        if record.status in {Status.PRESENT, Status.FLAGGED}:
            return record
        if record.decided_by_id:
            raise CheckInError('Your lecturer has already decided this attendance. Speak to them.', 403)
        record.latitude = latitude
        record.longitude = longitude
        record.accuracy_m = accuracy
        record.distance_m = distance
        record.located_at = timezone.now()
        record.device_id = device_id
        record.status = Status.PENDING if inside else Status.REJECTED
        record.save()

    if not inside:
        raise CheckInError(
            f'You are about {round(distance)} m away, outside the class area. Move closer and try again.', 403
        )
    return record


def scan(session, token):
    """Mark the student whose QR code the lecturer just scanned."""
    try:
        record_id = qr.read(token)
    except qr.InvalidQR as error:
        raise CheckInError(str(error)) from error

    with transaction.atomic():
        # Lock the session too, so ending it and scanning cannot overlap.
        session = Session.objects.select_for_update().get(pk=session.pk)
        _require_open(session)
        record = (
            AttendanceRecord.objects.select_for_update(of=('self',))
            .select_related('student')
            .filter(pk=record_id, session=session)
            .first()
        )
        if record is None:
            raise CheckInError('This QR code is for a different session.')
        _require_enrolled(session, record.student)
        if record.status in {Status.PRESENT, Status.FLAGGED}:
            raise CheckInError(f'{record.student.display_name} is already checked in.', 409)
        if record.status == Status.REJECTED:
            raise CheckInError(f'{record.student.display_name} is not inside the class area.', 403)

        record.flags = risk.find_flags(record)
        record.status = Status.FLAGGED if record.flags else Status.PRESENT
        record.method = AttendanceRecord.Method.QR
        record.marked_at = timezone.now()
        record.save()
    return record


def mark_manually(session, student, *, lecturer, reason):
    """For a student who is in the room but cannot use a phone."""
    _require_enrolled(session, student)
    with transaction.atomic():
        AttendanceRecord.objects.get_or_create(session=session, student=student)
        record = AttendanceRecord.objects.select_for_update().get(session=session, student=student)
        return _decide(record, Status.PRESENT, lecturer, 'attendance_marked_manually', reason,
                       method=AttendanceRecord.Method.MANUAL)


def review(record, *, decision, lecturer, reason):
    with transaction.atomic():
        record = AttendanceRecord.objects.select_for_update().get(pk=record.pk)
        return _decide(record, decision, lecturer, 'attendance_reviewed', reason,
                       method=record.method or AttendanceRecord.Method.MANUAL)


def _decide(record, new_status, lecturer, action, reason, method):
    before = record.status
    record.status = new_status
    record.method = method
    record.decided_by = lecturer
    record.marked_at = record.marked_at or timezone.now()
    record.save()
    audit.record(lecturer, action, record, before=before, after=str(new_status), reason=reason)
    return record


def _require_open(session):
    if not session.is_open:
        raise CheckInError('This session has ended.', 409)


def _require_enrolled(session, student):
    if not Enrollment.objects.filter(course_id=session.course_id, student=student).exists():
        raise CheckInError('Enrol in this course before checking in.', 403)
