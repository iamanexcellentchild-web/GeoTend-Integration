import math

from django.conf import settings
from rest_framework import serializers

from .models import AttendanceRecord, Session


class FiniteFloatField(serializers.FloatField):
    """FloatField accepts the text "nan", which slips past min/max checks."""

    def to_internal_value(self, data):
        value = super().to_internal_value(data)
        if not math.isfinite(value):
            self.fail('invalid')
        return value


class LocationSerializer(serializers.Serializer):
    latitude = FiniteFloatField(min_value=-90, max_value=90)
    longitude = FiniteFloatField(min_value=-180, max_value=180)


class JoinSessionSerializer(LocationSerializer):
    accuracy = FiniteFloatField(min_value=0)
    code = serializers.CharField(max_length=10)
    device_id = serializers.RegexField(r'^[A-Za-z0-9-]{16,64}$')
    # Set by the app when something in the browser is replacing the real GPS.
    tampered = serializers.BooleanField(default=False)

    def validate_code(self, value):
        return value.upper().replace(' ', '')


class CreateSessionSerializer(LocationSerializer):
    """The location is where the lecturer put the class on the map."""

    course_id = serializers.IntegerField()
    save_place = serializers.BooleanField(default=False)
    radius_m = FiniteFloatField(
        min_value=settings.SESSION_MIN_RADIUS_M, max_value=settings.SESSION_MAX_RADIUS_M, default=50
    )
    duration_minutes = serializers.IntegerField(min_value=5, max_value=settings.SESSION_MAX_MINUTES, default=60)


class MapLinkSerializer(serializers.Serializer):
    url = serializers.URLField(max_length=500)


class CourseReportSerializer(serializers.Serializer):
    start = serializers.DateField(required=False)
    end = serializers.DateField(required=False)
    required = serializers.IntegerField(min_value=0, max_value=100, default=75)


class ReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(min_length=3, max_length=300)


class ManualMarkSerializer(ReasonSerializer):
    student_id = serializers.IntegerField()


class ReviewSerializer(ReasonSerializer):
    decision = serializers.ChoiceField(
        choices=[AttendanceRecord.Status.PRESENT, AttendanceRecord.Status.REJECTED]
    )


class StudentSessionSerializer(serializers.ModelSerializer):
    """What students may see. Never add the join code or coordinates here."""

    course_code = serializers.CharField(source='course.code')
    course_title = serializers.CharField(source='course.title')
    is_open = serializers.BooleanField()

    class Meta:
        model = Session
        fields = ['id', 'course_id', 'course_code', 'course_title', 'is_open', 'start_time', 'expires_at']


class TeacherSessionSerializer(StudentSessionSerializer):
    class Meta(StudentSessionSerializer.Meta):
        fields = [*StudentSessionSerializer.Meta.fields, 'code', 'code_changes_at', 'radius_m', 'end_time']
