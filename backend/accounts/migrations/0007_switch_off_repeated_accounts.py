from django.db import migrations


def switch_off(apps, schema_editor):
    """Accounts that only repeated someone else's email got a placeholder in
    0003. Nobody can receive mail there, so an admin has to correct them."""
    apps.get_model('accounts', 'User').objects.filter(
        email__startswith='duplicate-', email__endswith='@invalid.example', is_superuser=False
    ).update(is_active=False)


class Migration(migrations.Migration):

    dependencies = [('accounts', '0006_remove_plain_text_codes')]

    operations = [migrations.RunPython(switch_off, migrations.RunPython.noop)]
