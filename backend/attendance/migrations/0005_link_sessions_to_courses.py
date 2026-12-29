"""Turn the course codes typed on old sessions into real courses."""

from datetime import timedelta

from django.db import migrations

from core.codes import random_code


def link_courses(apps, schema_editor):
    Course = apps.get_model('courses', 'Course')
    Enrollment = apps.get_model('courses', 'Enrollment')
    Session = apps.get_model('attendance', 'Session')
    Record = apps.get_model('attendance', 'AttendanceRecord')

    for session in Session.objects.order_by('pk'):
        code = ' '.join(session.course_code.upper().split())
        course, _ = Course.objects.get_or_create(
            lecturer_id=session.lecturer_id,
            code=code,
            defaults={'title': session.course_title, 'enrol_code': random_code(8)},
        )
        session.course = course
        # Old sessions never expired. Close them so none stays open for ever.
        session.end_time = session.end_time or session.start_time + timedelta(hours=1)
        session.expires_at = session.end_time
        session.status = 'ended'
        session.save()

        for student_id in Record.objects.filter(session=session).values_list('student_id', flat=True):
            enrollment, created = Enrollment.objects.get_or_create(course=course, student_id=student_id)
            if created or enrollment.enrolled_at > session.start_time:
                Enrollment.objects.filter(pk=enrollment.pk).update(enrolled_at=session.start_time)


class Migration(migrations.Migration):

    dependencies = [('attendance', '0004_add_course_and_checkin_fields')]

    operations = [migrations.RunPython(link_courses, migrations.RunPython.noop)]
