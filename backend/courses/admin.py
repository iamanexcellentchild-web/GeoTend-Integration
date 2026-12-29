from django.contrib import admin

from .models import Course, Enrollment


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ['code', 'title', 'lecturer', 'enrol_code']
    search_fields = ['code', 'title', 'lecturer__email']


@admin.register(Enrollment)
class EnrollmentAdmin(admin.ModelAdmin):
    list_display = ['course', 'student', 'enrolled_at']
    search_fields = ['course__code', 'student__email', 'student__matric_or_staff_id']
