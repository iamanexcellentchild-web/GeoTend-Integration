import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0006_remove_plain_text_codes'),
        ('courses', '0001_initial'),
        ('attendance', '0003_announcement'),
    ]

    operations = [
        migrations.AlterField('session', 'id', models.BigAutoField(
            auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
        migrations.AlterField('attendancerecord', 'id', models.BigAutoField(
            auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
        migrations.AddField('session', 'course', models.ForeignKey(
            null=True, on_delete=django.db.models.deletion.CASCADE, related_name='sessions', to='courses.course')),
        migrations.AddField('session', 'expires_at', models.DateTimeField(null=True)),
        migrations.RenameField('attendancerecord', 'used_at', 'marked_at'),
        migrations.AddField('attendancerecord', 'method', models.CharField(
            blank=True, choices=[('qr', 'QR scan'), ('manual', 'Marked by lecturer')], default='', max_length=10),
            preserve_default=False),
        migrations.AddField('attendancerecord', 'decided_by', models.ForeignKey(
            blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='+',
            to=settings.AUTH_USER_MODEL)),
        migrations.AddField('attendancerecord', 'flags', models.JSONField(blank=True, default=list)),
        migrations.AddField('attendancerecord', 'accuracy_m', models.FloatField(blank=True, null=True)),
        migrations.AddField('attendancerecord', 'located_at', models.DateTimeField(blank=True, null=True)),
        migrations.AddField('attendancerecord', 'device_id', models.CharField(
            blank=True, default='', max_length=64), preserve_default=False),
        migrations.AlterField('attendancerecord', 'status', models.CharField(
            choices=[('pending', 'Pending'), ('present', 'Present'), ('flagged', 'Flagged'),
                     ('rejected', 'Rejected')],
            default='pending', max_length=10)),
    ]
