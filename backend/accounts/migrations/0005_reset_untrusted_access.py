"""Before this release anyone could register as a teacher or admin, and the
"verified" flag could be set without receiving an email. Existing accounts keep
their data but have to earn both again."""

import re

from django.db import migrations


def reset_access(apps, schema_editor):
    User = apps.get_model('accounts', 'User')
    for user in User.objects.all():
        user.matric_or_staff_id = (user.matric_or_staff_id or '').strip().upper() or None
        # The old sign-up form made these up from the clock.
        if user.matric_or_staff_id and re.fullmatch(r'[ST]-\d{13}', user.matric_or_staff_id):
            user.matric_or_staff_id = None
        if user.is_superuser:
            user.role = 'admin'
            user.is_email_verified = True
        else:
            user.is_email_verified = False
            if user.role in {'teacher', 'admin'}:
                user.role = 'teacher'
                user.teacher_status = 'pending'
        user.save()


class Migration(migrations.Migration):

    dependencies = [('accounts', '0004_teacher_approval_and_email_codes')]

    operations = [migrations.RunPython(reset_access, migrations.RunPython.noop)]
