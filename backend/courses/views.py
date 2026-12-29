from django.db.models import Count
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from core import audit
from core.permissions import IsApprovedTeacher, IsCompleteStudent, RoleByMethodMixin

from .access import owned_course, visible_courses
from .models import Course, Enrollment
from .serializers import CourseSerializer, EnrolledStudentSerializer, EnrolSerializer, TeacherCourseSerializer


class CourseListView(RoleByMethodMixin, APIView):
    def get(self, request):
        courses = visible_courses(request.user).select_related('lecturer')
        if request.user.is_approved_teacher:
            courses = courses.annotate(student_count=Count('enrollments'))
            return Response(TeacherCourseSerializer(courses, many=True).data)
        return Response(CourseSerializer(courses, many=True).data)

    def post(self, request):
        serializer = TeacherCourseSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save(lecturer=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class EnrolView(APIView):
    permission_classes = [IsCompleteStudent]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'enrol'

    def post(self, request):
        serializer = EnrolSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        course = Course.objects.filter(enrol_code=serializer.validated_data['enrol_code']).first()
        if course is None:
            raise ValidationError({'detail': 'No course uses that enrolment code.'})
        _, created = Enrollment.objects.get_or_create(course=course, student=request.user)
        return Response(
            CourseSerializer(course).data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK
        )


class CourseStudentsView(APIView):
    permission_classes = [IsApprovedTeacher]

    def get(self, request, course_id):
        enrollments = owned_course(request.user, course_id).enrollments.select_related('student')
        return Response(
            EnrolledStudentSerializer(
                enrollments.order_by('student__last_name', 'student__first_name'), many=True
            ).data
        )


class CourseStudentView(APIView):
    permission_classes = [IsApprovedTeacher]

    def delete(self, request, course_id, student_id):
        course = owned_course(request.user, course_id)
        get_object_or_404(Enrollment, course=course, student_id=student_id).delete()
        audit.record(request.user, 'student_removed', course, student=student_id)
        return Response(status=status.HTTP_204_NO_CONTENT)
