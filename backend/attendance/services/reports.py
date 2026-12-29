"""One roster feeds the live list, the analytics and the CSV, so they agree."""

import csv
import io
from collections import Counter

from django.db.models import Q
from django.utils import timezone

from courses.models import Enrollment

from ..models import AttendanceRecord, Session

Status = AttendanceRecord.Status
ATTENDED = {Status.PRESENT, Status.FLAGGED}


def roster(session):
    """Every student expected at a session, with what happened to them."""
    closed_at = session.closed_at
    records = {
        record.student_id: record
        for record in session.attendance_records.select_related('student')
    }
    students = {
        enrollment.student_id: enrollment.student
        for enrollment in Enrollment.objects.filter(
            course_id=session.course_id, enrolled_at__lte=closed_at or timezone.now()
        ).select_related('student')
    }
    # Keep students who attended and later left the course.
    students.update({student_id: record.student for student_id, record in records.items()})

    rows = []
    for student_id, student in students.items():
        record = records.get(student_id)
        status = record.status if record else 'absent'
        if closed_at and status == Status.PENDING:
            status = 'absent'
        rows.append({
            'record_id': record.pk if record else None,
            'student_id': student_id,
            'name': student.display_name,
            'matric_or_staff_id': student.matric_or_staff_id or '',
            'status': str(status),
            'method': record.method if record else '',
            'flags': record.flags if record else [],
            'distance_m': round(record.distance_m) if record and record.distance_m is not None else None,
            'marked_at': record.marked_at if record else None,
        })
    return sorted(rows, key=lambda row: row['name'].lower())


def analytics(session):
    counts = Counter(row['status'] for row in roster(session))
    total = sum(counts.values())
    attended = counts['present'] + counts['flagged']
    return {
        'session_id': session.pk,
        'course_id': session.course_id,
        'course_code': session.course.code,
        'course_title': session.course.title,
        'is_open': session.is_open,
        'start_time': session.start_time,
        'expected': total,
        'present': counts['present'],
        'flagged': counts['flagged'],
        'rejected': counts['rejected'],
        'pending': counts['pending'],
        'absent': counts['absent'],
        'attendance_rate': round(attended / total * 100, 1) if total else 0,
    }


def safe_cell(value):
    """Stop Excel and Sheets from running a name like "=HYPERLINK(...)"."""
    text = '' if value is None else str(value)
    return f"'{text}" if text.lstrip()[:1] in {'=', '+', '-', '@'} or text[:1] in {'\t', '\r', '\n'} else text


def as_csv(session):
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['Name', 'Matric number', 'Status', 'Method', 'Marked at', 'Distance (m)', 'Flags'])
    for row in roster(session):
        marked_at = row['marked_at']
        writer.writerow([safe_cell(value) for value in (
            row['name'],
            row['matric_or_staff_id'],
            row['status'],
            row['method'],
            timezone.localtime(marked_at).strftime('%Y-%m-%d %H:%M') if marked_at else '',
            row['distance_m'],
            ' '.join(row['flags']),
        )])
    return output.getvalue()


def student_history(student):
    """Every session a student was expected at, newest first."""
    records = {record.session_id: record for record in AttendanceRecord.objects.filter(student=student)}
    enrolled_since = dict(Enrollment.objects.filter(student=student).values_list('course_id', 'enrolled_at'))
    sessions = (
        Session.objects.filter(Q(course_id__in=enrolled_since) | Q(pk__in=records))
        .select_related('course')
        .order_by('-start_time')
    )
    history = []
    for session in sessions:
        record = records.get(session.pk)
        closed_at = session.closed_at
        if record is None and closed_at and closed_at < enrolled_since[session.course_id]:
            continue  # held before they enrolled
        status = record.status if record else Status.PENDING
        if closed_at and status == Status.PENDING:
            status = 'absent'
        history.append({
            'session_id': session.pk,
            'course_code': session.course.code,
            'course_title': session.course.title,
            'status': str(status),
            'is_open': closed_at is None,
            'start_time': session.start_time,
            'marked_at': record.marked_at if record else None,
        })
    return history
