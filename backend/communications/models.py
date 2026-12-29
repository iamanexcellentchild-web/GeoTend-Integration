import uuid

from django.conf import settings
from django.db import models

from courses.models import Course


def material_path(instance, filename):
    """Never use the uploaded name on disk; it is only shown to people."""
    return f'materials/{uuid.uuid4().hex}.{instance.kind}'


class Announcement(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='announcements')
    title = models.CharField(max_length=150)
    body = models.TextField(max_length=5000, blank=True)
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='announcements')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.course.code}: {self.title}'


class Material(models.Model):
    class Kind(models.TextChoices):
        PDF = 'pdf', 'PDF'
        PPTX = 'pptx', 'PowerPoint'

    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='materials')
    title = models.CharField(max_length=150)
    kind = models.CharField(max_length=4, choices=Kind.choices)
    file = models.FileField(upload_to=material_path)
    original_name = models.CharField(max_length=150)
    size = models.PositiveIntegerField()
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.course.code}: {self.title}'
