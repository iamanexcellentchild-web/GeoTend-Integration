from django.conf import settings
from django.db import models

from core.codes import random_code


def new_enrol_code():
    return random_code(8)


class Course(models.Model):
    code = models.CharField(max_length=20)
    title = models.CharField(max_length=100, blank=True)
    lecturer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='courses_taught')
    enrol_code = models.CharField(max_length=8, unique=True, default=new_enrol_code)
    students = models.ManyToManyField(settings.AUTH_USER_MODEL, through='Enrollment', related_name='courses_taken')
    # Where this class usually holds, saved by the lecturer.
    class_latitude = models.FloatField(null=True, blank=True)
    class_longitude = models.FloatField(null=True, blank=True)
    class_radius_m = models.FloatField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['code']
        constraints = [
            models.UniqueConstraint(fields=['lecturer', 'code'], name='one_course_code_per_lecturer'),
        ]

    def __str__(self):
        return f'{self.code} {self.title}'.strip()


class Enrollment(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='enrollments')
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='enrollments')
    enrolled_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['course', 'student'], name='one_enrollment_per_student'),
        ]

    def __str__(self):
        return f'{self.student} in {self.course}'
