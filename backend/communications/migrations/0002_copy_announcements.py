"""Move announcements out of the attendance app and onto real courses."""

from django.db import migrations

from core.codes import random_code


def copy_announcements(apps, schema_editor):
    Old = apps.get_model('attendance', 'Announcement')
    New = apps.get_model('communications', 'Announcement')
    Course = apps.get_model('courses', 'Course')
    for old in Old.objects.order_by('pk'):
        course, _ = Course.objects.get_or_create(
            lecturer_id=old.author_id,
            code=' '.join(old.course_code.upper().split()),
            defaults={'enrol_code': random_code(8)},
        )
        new = New.objects.create(course=course, title=old.title, body=old.body, author_id=old.author_id)
        New.objects.filter(pk=new.pk).update(created_at=old.created_at)


class Migration(migrations.Migration):

    dependencies = [
        ('communications', '0001_initial'),
        ('attendance', '0005_link_sessions_to_courses'),
    ]

    operations = [migrations.RunPython(copy_announcements, migrations.RunPython.noop)]
