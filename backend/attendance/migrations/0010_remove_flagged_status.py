from django.db import migrations, models


def flagged_to_present(apps, schema_editor):
    """Doubtful check-ins are now rejected at once. Older flagged ones counted
    as attended, so they stay that way."""
    apps.get_model('attendance', 'AttendanceRecord').objects.filter(status='flagged').update(status='present')


class Migration(migrations.Migration):

    dependencies = [('attendance', '0009_one_check_in_per_device')]

    operations = [
        migrations.RunPython(flagged_to_present, migrations.RunPython.noop),
        migrations.AlterField(
            'attendancerecord', 'status',
            models.CharField(
                max_length=10, default='pending',
                choices=[('pending', 'Not checked in'), ('present', 'Present'), ('rejected', 'Rejected')],
            ),
        ),
    ]
