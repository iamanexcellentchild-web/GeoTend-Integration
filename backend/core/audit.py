from .models import AuditEvent


def record(actor, action, target, **detail):
    """Write an audit event. `target` is any saved model instance."""
    return AuditEvent.objects.create(
        actor=actor,
        action=action,
        target=f'{target._meta.model_name}:{target.pk}',
        detail=detail,
    )
