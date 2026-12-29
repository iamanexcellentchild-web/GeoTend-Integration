from rest_framework import serializers

from .models import Course, Enrollment


class CourseSerializer(serializers.ModelSerializer):
    lecturer_name = serializers.CharField(source='lecturer.display_name', read_only=True)

    class Meta:
        model = Course
        fields = ['id', 'code', 'title', 'lecturer_name']


class TeacherCourseSerializer(CourseSerializer):
    """Adds what only the course's own lecturer may see."""

    student_count = serializers.IntegerField(read_only=True, default=0)

    class Meta(CourseSerializer.Meta):
        fields = [*CourseSerializer.Meta.fields, 'enrol_code', 'student_count']
        read_only_fields = ['enrol_code']

    def validate_code(self, value):
        value = ' '.join(value.upper().split())
        if Course.objects.filter(lecturer=self.context['request'].user, code=value).exists():
            raise serializers.ValidationError('You already have a course with this code.')
        return value


class EnrolSerializer(serializers.Serializer):
    enrol_code = serializers.CharField(max_length=12)

    def validate_enrol_code(self, value):
        return value.upper().replace(' ', '')


class EnrolledStudentSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source='student.id')
    name = serializers.CharField(source='student.display_name')
    matric_or_staff_id = serializers.CharField(source='student.matric_or_staff_id')

    class Meta:
        model = Enrollment
        fields = ['id', 'name', 'matric_or_staff_id', 'enrolled_at']
