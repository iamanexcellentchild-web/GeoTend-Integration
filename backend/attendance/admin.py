from django.contrib import admin

from .models import AttendanceRecord, Session


@admin.register(Session)
class SessionAdmin(admin.ModelAdmin):
    list_display = ['course', 'start_time', 'expires_at', 'status']
    list_filter = ['status']


@admin.register(AttendanceRecord)
class AttendanceRecordAdmin(admin.ModelAdmin):
    """Read only: attendance changes go through the app, which audits them."""

    list_display = ['student', 'session', 'status', 'method', 'marked_at']
    list_filter = ['status', 'method']
    search_fields = ['student__email', 'student__matric_or_staff_id']

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
