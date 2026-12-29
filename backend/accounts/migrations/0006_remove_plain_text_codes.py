from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [('accounts', '0005_reset_untrusted_access')]

    operations = [
        migrations.RemoveField(model_name='user', name='email_verification_code'),
        migrations.RemoveField(model_name='user', name='email_verification_sent_at'),
    ]
