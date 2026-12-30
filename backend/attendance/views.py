from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from core import audit
from core.permissions import IsApprovedTeacher, IsCompleteStudent, IsStudent, RoleByMethodMixin
from courses.access import owned_course, visible_courses

from .models import AttendanceRecord, Session
from .serializers import (
    CourseReportSerializer,
    CreateSessionSerializer,
    JoinSessionSerializer,
    ManualMarkSerializer,
    MapLinkSerializer,
    ReviewSerializer,
    StudentSessionSerializer,
    TeacherSessionSerializer,
)
from .services import checkin, maps, reports


def csv_response(text, name):
    # The byte order mark makes Excel read accented names correctly.
    response = HttpResponse('\ufeff' + text, content_type='text/csv; charset=utf-8')
    response['Content-Disposition'] = f'attachment; filename="{slugify(name)}.csv"'
    response['Cache-Control'] = 'no-store'
    return response


class CheckInMixin:
    """Turns a CheckInError into the matching HTTP response."""

    def handle_exception(self, error):
        if isinstance(error, checkin.CheckInError):
            refusal = APIException(str(error))
            refusal.status_code = error.status
            error = refusal
        return super().handle_exception(error)

    def read(self, serializer_class):
        serializer = serializer_class(data=self.request.data)
        serializer.is_valid(raise_exception=True)
        return dict(serializer.validated_data)


class TeacherSessionView(CheckInMixin, APIView):
    """Base for pages about one session, open only to its own lecturer."""

    permission_classes = [IsApprovedTeacher]

    def get_session(self, session_id):
        return get_object_or_404(
            Session.objects.select_related('course'), pk=session_id, course__lecturer=self.request.user
        )


class SessionListView(RoleByMethodMixin, CheckInMixin, APIView):
    def get(self, request):
        sessions = Session.objects.filter(course__in=visible_courses(request.user)).select_related('course')
        if request.user.is_approved_teacher:
            return Response(TeacherSessionSerializer(sessions[:100], many=True).data)
        return Response(StudentSessionSerializer(sessions.open(), many=True).data)

    def post(self, request):
        data = self.read(CreateSessionSerializer)
        course = owned_course(request.user, data.pop('course_id'))
        session = checkin.start_session(course, **data)
        return Response(TeacherSessionSerializer(session).data, status=status.HTTP_201_CREATED)


class MapLinkView(CheckInMixin, APIView):
    """The full address behind a short Google Maps link."""

    permission_classes = [IsApprovedTeacher]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'map_link'

    def post(self, request):
        url = maps.expand(self.read(MapLinkSerializer)['url'])
        if url is None:
            raise checkin.CheckInError('That link does not open a place on Google Maps.')
        return Response({'url': url})


class SessionDetailView(TeacherSessionView):
    """Everything the lecturer's session page shows, in one request."""

    def get(self, request, session_id):
        session = checkin.refresh_code(self.get_session(session_id))
        students = reports.roster(session)
        return Response({
            'session': TeacherSessionSerializer(session).data,
            'summary': reports.summarise(students),
            'students': students,
        })


class SessionEndView(TeacherSessionView):
    def post(self, request, session_id):
        session = checkin.end_session(self.get_session(session_id))
        return Response(TeacherSessionSerializer(session).data)


class SessionExportView(TeacherSessionView):
    def get(self, request, session_id):
        session = self.get_session(session_id)
        audit.record(request.user, 'attendance_exported', session)
        return csv_response(reports.as_csv(session), f'{session.course.code}-{session.start_time:%Y-%m-%d}')


class CourseReportView(APIView):
    """Attendance over all of a course's classes, or those between two dates."""

    permission_classes = [IsApprovedTeacher]

    def get(self, request, course_id):
        course, report, _ = self.build(request, course_id)
        return Response({
            'course_code': course.code,
            'classes': len(report['sessions']),
            'students': [
                {key: value for key, value in row.items() if key != 'results'} for row in report['students']
            ],
        })

    def build(self, request, course_id):
        course = owned_course(request.user, course_id)
        query = CourseReportSerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        required = query.validated_data.pop('required')
        return course, reports.course_report(course, **query.validated_data), required


class CourseReportExportView(CourseReportView):
    def get(self, request, course_id):
        course, report, required = self.build(request, course_id)
        audit.record(request.user, 'course_report_exported', course)
        return csv_response(reports.course_report_csv(report, required), f'{course.code}-attendance')


def marked_response(record):
    student = record.student
    return Response({
        'record_id': record.pk,
        'name': student.display_name,
        'matric_or_staff_id': student.matric_or_staff_id or '',
        'status': record.status,
        'flags': record.flags,
    })


class ManualMarkView(TeacherSessionView):
    def post(self, request, session_id):
        data = self.read(ManualMarkSerializer)
        session = self.get_session(session_id)
        student = get_object_or_404(session.course.students, pk=data['student_id'])
        return marked_response(
            checkin.mark_manually(session, student, lecturer=request.user, reason=data['reason'])
        )


class RecordReviewView(CheckInMixin, APIView):
    permission_classes = [IsApprovedTeacher]

    def post(self, request, record_id):
        data = self.read(ReviewSerializer)
        record = get_object_or_404(AttendanceRecord, pk=record_id, session__course__lecturer=request.user)
        return marked_response(checkin.review(record, lecturer=request.user, **data))


class SessionJoinView(CheckInMixin, APIView):
    """A student checks in with the class code and their location."""

    permission_classes = [IsCompleteStudent]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'join'

    def post(self, request):
        record = checkin.check_in(request.user, **self.read(JoinSessionSerializer))
        return Response({'session': StudentSessionSerializer(record.session).data, 'status': record.status})


class AttendanceHistoryView(APIView):
    permission_classes = [IsStudent]

    def get(self, request):
        return Response(reports.student_history(request.user))
