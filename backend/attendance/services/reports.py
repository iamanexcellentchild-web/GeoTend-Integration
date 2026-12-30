"""One roster feeds the student list, the totals and the CSV, so they agree."""

import csv
import io
from collections import Counter

from django.db.models import Q
from django.utils import timezone

from courses.models import Enrollment

from ..models import AttendanceRecord, Session

Status = AttendanceRecord.Status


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
        status = record.status if record else Status.PENDING
        if closed_at and status == Status.PENDING:
            status = 'absent'
        rows.append({
            'record_id': record.pk if record else None,
            'student_id': student_id,
            'name': student.display_name,
            'matric_or_staff_id': student.matric_or_staff_id or '',
            'department': student.department,
            'status': str(status),
            'method': record.method if record else '',
            'flags': record.flags if record else [],
            'distance_m': round(record.distance_m) if record and record.distance_m is not None else None,
            'marked_at': record.marked_at if record else None,
        })
    return sorted(rows, key=lambda row: row['name'].lower())


def summarise(rows):
    counts = Counter(row['status'] for row in rows)
    return {
        **{status: counts[status] for status in ('present', 'pending', 'rejected', 'absent')},
        'expected': len(rows),
        'attendance_rate': round(counts['present'] / len(rows) * 100, 1) if rows else 0,
    }


def safe_cell(value):
    """Stop Excel and Sheets from running a name like "=HYPERLINK(...)"."""
    text = '' if value is None else str(value)
    return f"'{text}" if text.lstrip()[:1] in {'=', '+', '-', '@'} or text[:1] in {'\t', '\r', '\n'} else text


def as_csv(session):
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['Name', 'Matric number', 'Department', 'Status', 'Method', 'Marked at', 'Distance (m)', 'Flags'])
    for row in roster(session):
        marked_at = row['marked_at']
        writer.writerow([safe_cell(value) for value in (
            row['name'],
            row['matric_or_staff_id'],
            row['department'],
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


def course_report(course, start=None, end=None):
    """Each enrolled student's attendance over a course's finished classes.

    A session where nobody was present was a mistake or a test, not a class.
    Students are not blamed for classes held before they enrolled.
    """
    sessions = Session.objects.filter(
        course=course, pk__in=AttendanceRecord.objects.filter(status=Status.PRESENT).values('session_id'))
    if start:
        sessions = sessions.filter(start_time__date__gte=start)
    if end:
        sessions = sessions.filter(start_time__date__lte=end)
    sessions = [session for session in sessions.order_by('start_time') if session.closed_at]
    statuses = {
        (student_id, session_id): status
        for student_id, session_id, status in AttendanceRecord.objects.filter(
            session__in=sessions).values_list('student_id', 'session_id', 'status')
    }

    rows = []
    for enrollment in Enrollment.objects.filter(course=course).select_related('student'):
        student = enrollment.student
        results = []  # one for each session; None means it was before they enrolled
        for session in sessions:
            status = statuses.get((student.pk, session.pk))
            if status is None and session.closed_at < enrollment.enrolled_at:
                results.append(None)
            else:
                results.append('absent' if status in {None, Status.PENDING} else str(status))
        held = len(results) - results.count(None)
        attended = results.count(Status.PRESENT)
        rows.append({
            'student_id': student.pk,
            'name': student.display_name,
            'matric_or_staff_id': student.matric_or_staff_id or '',
            'department': student.department,
            'attended': attended,
            'held': held,
            'percentage': round(attended / held * 100, 1) if held else None,
            'results': results,
        })
    return {'sessions': sessions, 'students': sorted(rows, key=lambda row: row['name'].lower())}


def course_report_csv(report, required):
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        'Name', 'Matric number', 'Department', 'Attended', 'Classes held', 'Percentage', f'Reached {required}%',
        *(timezone.localtime(session.start_time).strftime('%Y-%m-%d %H:%M') for session in report['sessions']),
    ])
    for row in report['students']:
        reached = 'Yes' if row['attended'] * 100 >= required * row['held'] else 'No'
        writer.writerow([safe_cell(value) for value in (
            row['name'], row['matric_or_staff_id'], row['department'], row['attended'], row['held'],
            row['percentage'], reached if row['held'] else '',
            *(result or 'not enrolled' for result in row['results']),
        )])
    return output.getvalue()
