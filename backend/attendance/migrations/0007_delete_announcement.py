from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('attendance', '0006_finish_course_link'),
        ('communications', '0002_copy_announcements'),
    ]

    operations = [migrations.DeleteModel('Announcement')]
