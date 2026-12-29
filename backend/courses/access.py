"""Which courses a user may see. Every app uses these to scope its queries."""

from django.shortcuts import get_object_or_404

from .models import Course


def visible_courses(user):
    if user.is_approved_teacher:
        return Course.objects.filter(lecturer=user)
    if user.role == user.Role.STUDENT:
        return Course.objects.filter(enrollments__student=user)
    return Course.objects.none()


def owned_course(user, course_id):
    """A course this lecturer teaches, or 404."""
    return get_object_or_404(Course, pk=course_id, lecturer=user)
