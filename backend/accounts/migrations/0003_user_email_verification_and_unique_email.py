from django.db import migrations, models


def make_emails_unique(apps, schema_editor):
    """Older databases can hold blank or repeated emails, which would stop the
    unique rule below. A superuser, or else the oldest account, keeps the address."""
    User = apps.get_model('accounts', 'User')
    taken = set()
    for user in User.objects.order_by('-is_superuser', 'pk'):
        email = user.email.strip().lower()
        if not email or email in taken:
            email = f'duplicate-{user.pk}@invalid.example'
        taken.add(email)
        User.objects.filter(pk=user.pk).update(email=email)


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0002_alter_user_id_alter_user_role'),
    ]

    operations = [
        migrations.RunPython(make_emails_unique, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='user',
            name='email',
            field=models.EmailField(max_length=254, unique=True),
        ),
        migrations.AddField(
            model_name='user',
            name='email_verification_code',
            field=models.CharField(blank=True, max_length=6, null=True),
        ),
        migrations.AddField(
            model_name='user',
            name='email_verification_sent_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
