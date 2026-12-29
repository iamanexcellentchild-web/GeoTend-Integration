import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [('attendance', '0005_link_sessions_to_courses')]

    operations = [
        migrations.AlterField('session', 'course', models.ForeignKey(
            on_delete=django.db.models.deletion.CASCADE, related_name='sessions', to='courses.course')),
        migrations.AlterField('session', 'expires_at', models.DateTimeField()),
        migrations.AlterField('session', 'radius_m', models.FloatField(default=50)),
        migrations.RemoveField('session', 'course_code'),
        migrations.RemoveField('session', 'course_title'),
        migrations.RemoveField('session', 'lecturer'),
        migrations.RemoveField('attendancerecord', 'qr_token'),
        migrations.RemoveField('attendancerecord', 'used'),
        migrations.AlterModelOptions('session', {'ordering': ['-start_time']}),
        migrations.AddConstraint('session', models.UniqueConstraint(
            condition=models.Q(('status', 'active')), fields=('code',), name='unique_active_session_code')),
    ]
