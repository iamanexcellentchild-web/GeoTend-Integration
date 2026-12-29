"""The attendance rules. Views call these and only deal with HTTP."""

from datetime import timedelta

from django.db import IntegrityError, transaction
from django.utils import timezone

from core import audit
from core.codes import random_code
from courses.models import Course, Enrollment

from ..models import AttendanceRecord, Session
from .location import find_flags, haversine_distance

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


def refresh_code(session):
    """Give an open session a new code once the current one is old enough.

    This runs whenever the code is shown or used, so no timer is needed. The
    old code stops working as soon as the new one is saved.
    """
    for _ in range(5):
        if not session.is_open or timezone.now() < session.code_changes_at:
            return session
        try:
            with transaction.atomic():
                # Look again under a lock, so two requests make one new code.
                session = Session.objects.select_for_update(of=('self',)).select_related('course').get(pk=session.pk)
                if session.is_open and timezone.now() >= session.code_changes_at:
                    session.code = random_code(6)
                    session.code_changed_at = timezone.now()
                    session.save(update_fields=['code', 'code_changed_at'])
        except IntegrityError:
            session.refresh_from_db()  # that code is in use, try another
    return session


def check_in(student, *, code, latitude, longitude, accuracy, device_id):
    """Mark a student present: the right code, from inside the class area.

    A refused location is saved before the error is raised, so the lecturer
    sees the attempt.
    """
    session = Session.objects.open().filter(code=code).select_related('course').first()
    if session is None or refresh_code(session).code != code:
        raise CheckInError('That code is not in use. Enter the one showing now.', 404)
    _require_enrolled(session, student)
    distance = haversine_distance(latitude, longitude, session.latitude, session.longitude)
    inside = distance <= session.radius_m

    with transaction.atomic():
        AttendanceRecord.objects.get_or_create(session=session, student=student)
        record = (
            AttendanceRecord.objects.select_for_update(of=('self',))
            .select_related('session__course').get(session=session, student=student)
        )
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
        record.status = Status.REJECTED
        if inside:
            record.flags = find_flags(record)
            record.status = Status.FLAGGED if record.flags else Status.PRESENT
            record.method = AttendanceRecord.Method.QR
            record.marked_at = record.located_at
        record.save()

    if not inside:
        raise CheckInError(
            f'You are about {round(distance)} m away, outside the class area. Move closer and try again.', 403
        )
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


def _require_enrolled(session, student):
    if not Enrollment.objects.filter(course_id=session.course_id, student=student).exists():
        raise CheckInError('Enrol in this course before checking in.', 403)
