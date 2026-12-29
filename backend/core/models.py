from django.conf import settings
from django.db import models


class AuditEvent(models.Model):
    """A permanent note of who changed an attendance or access decision."""

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='audit_events'
    )
    action = models.CharField(max_length=50, db_index=True)
    target = models.CharField(max_length=100)
    detail = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.action} on {self.target}'
