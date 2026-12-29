import accounts.models
import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [('accounts', '0003_user_email_verification_and_unique_email')]

    operations = [
        migrations.AlterModelManagers(
            name='user', managers=[('objects', accounts.models.GeoTendUserManager())],
        ),
        migrations.AlterField(
            model_name='user',
            name='id',
            field=models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID'),
        ),
        migrations.AddField(
            model_name='user',
            name='teacher_status',
            field=models.CharField(
                choices=[
                    ('none', 'Not a teacher'),
                    ('pending', 'Waiting for approval'),
                    ('approved', 'Approved'),
                    ('rejected', 'Rejected'),
                ],
                default='none',
                max_length=10,
            ),
        ),
        migrations.CreateModel(
            name='EmailCode',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('purpose', models.CharField(
                    choices=[('verify', 'Verify email'), ('reset', 'Reset password')], max_length=10)),
                ('code_hash', models.CharField(max_length=64)),
                ('attempts', models.PositiveSmallIntegerField(default=0)),
                ('sent_at', models.DateTimeField(default=django.utils.timezone.now)),
                ('user', models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE, related_name='email_codes',
                    to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'constraints': [
                    models.UniqueConstraint(fields=('user', 'purpose'), name='one_email_code_per_purpose'),
                ],
            },
        ),
    ]
