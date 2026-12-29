from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from core import audit

from .models import User


@admin.register(User)
class GeoTendUserAdmin(UserAdmin):
    list_display = ['email', 'display_name', 'matric_or_staff_id', 'department', 'role', 'teacher_status', 'is_email_verified']
    list_filter = ['teacher_status', 'role', 'is_email_verified', 'is_staff', 'is_active']
    search_fields = ['email', 'first_name', 'last_name', 'matric_or_staff_id']
    ordering = ['email']
    actions = ['approve_teachers', 'reject_teachers']
    fieldsets = UserAdmin.fieldsets + (
        ('GeoTend', {'fields': ('role', 'teacher_status', 'matric_or_staff_id', 'department', 'is_email_verified')}),
    )
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('username', 'email', 'role', 'teacher_status', 'usable_password', 'password1', 'password2'),
        }),
    )

    def _decide(self, request, queryset, new_status):
        teachers = queryset.filter(role=User.Role.TEACHER).exclude(teacher_status=new_status)
        count = 0
        for user in teachers:
            user.teacher_status = new_status
            user.save(update_fields=['teacher_status'])
            audit.record(request.user, f'teacher_{new_status}', user)
            count += 1
        self.message_user(request, f'{count} teacher account(s) {new_status}.')

    @admin.action(description='Approve selected teachers', permissions=['change'])
    def approve_teachers(self, request, queryset):
        self._decide(request, queryset, User.TeacherStatus.APPROVED)

    @admin.action(description='Reject selected teachers', permissions=['change'])
    def reject_teachers(self, request, queryset):
        self._decide(request, queryset, User.TeacherStatus.REJECTED)

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        access_fields = {'role', 'teacher_status', 'is_staff', 'is_superuser'} & set(form.changed_data)
        if access_fields:
            audit.record(
                request.user, 'access_changed', obj,
                **{field: getattr(obj, field) for field in sorted(access_fields)},
            )
