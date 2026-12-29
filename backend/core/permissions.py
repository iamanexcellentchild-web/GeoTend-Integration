"""Role checks shared by every app. Object ownership is checked in the views
by filtering querysets, so other people's objects look like they don't exist."""

from rest_framework.permissions import IsAuthenticated


class IsStudent(IsAuthenticated):
    message = 'Student access required.'

    def has_permission(self, request, view):
        user = request.user
        return super().has_permission(request, view) and user.is_email_verified and user.role == user.Role.STUDENT


class IsCompleteStudent(IsStudent):
    """For anything that puts a student on a class list."""

    message = 'Add your name, matric number and department to your profile first.'

    def has_permission(self, request, view):
        return super().has_permission(request, view) and request.user.profile_complete


class IsApprovedTeacher(IsAuthenticated):
    message = 'An approved lecturer account is required.'

    def has_permission(self, request, view):
        return super().has_permission(request, view) and request.user.is_approved_teacher


class HasAppRole(IsAuthenticated):
    """Any verified student or approved lecturer."""

    message = 'Your account does not have access yet.'

    def has_permission(self, request, view):
        user = request.user
        return super().has_permission(request, view) and (
            user.is_approved_teacher or (user.is_email_verified and user.role == user.Role.STUDENT)
        )


class RoleByMethodMixin:
    """Views where anyone with a role can read but only lecturers can write."""

    def get_permissions(self):
        return [HasAppRole() if self.request.method in {'GET', 'HEAD', 'OPTIONS'} else IsApprovedTeacher()]
