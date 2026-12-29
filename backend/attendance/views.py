from django.conf import settings
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from core import audit
from core.permissions import IsApprovedTeacher, IsStudent, RoleByMethodMixin
from courses.access import owned_course, visible_courses

from .models import AttendanceRecord, Session
from .serializers import (
    CheckInLocationSerializer,
    CreateSessionSerializer,
    JoinSessionSerializer,
    ManualMarkSerializer,
    ReviewSerializer,
    ScanSerializer,
    StudentSessionSerializer,
    TeacherSessionSerializer,
)
from .services import checkin, qr, reports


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
        data.pop('accuracy')
        course = owned_course(request.user, data.pop('course_id'))
        session = checkin.start_session(course, **data)
        return Response(TeacherSessionSerializer(session).data, status=status.HTTP_201_CREATED)


class SessionDetailView(TeacherSessionView):
    def get(self, request, session_id):
        return Response(TeacherSessionSerializer(self.get_session(session_id)).data)


class SessionEndView(TeacherSessionView):
    def post(self, request, session_id):
        session = checkin.end_session(self.get_session(session_id))
        return Response(TeacherSessionSerializer(session).data)


class SessionRosterView(TeacherSessionView):
    def get(self, request, session_id):
        return Response(reports.roster(self.get_session(session_id)))


class SessionAnalyticsView(TeacherSessionView):
    def get(self, request, session_id):
        return Response(reports.analytics(self.get_session(session_id)))


class SessionExportView(TeacherSessionView):
    def get(self, request, session_id):
        session = self.get_session(session_id)
        audit.record(request.user, 'attendance_exported', session)
        # The byte order mark makes Excel read accented names correctly.
        response = HttpResponse('\ufeff' + reports.as_csv(session), content_type='text/csv; charset=utf-8')
        name = f'{slugify(session.course.code)}-{session.start_time:%Y-%m-%d}'
        response['Content-Disposition'] = f'attachment; filename="{name}.csv"'
        response['Cache-Control'] = 'no-store'
        return response


def marked_response(record):
    student = record.student
    return Response({
        'record_id': record.pk,
        'name': student.display_name,
        'matric_or_staff_id': student.matric_or_staff_id or '',
        'status': record.status,
        'flags': record.flags,
    })


class SessionScanView(TeacherSessionView):
    def post(self, request, session_id):
        data = self.read(ScanSerializer)
        return marked_response(checkin.scan(self.get_session(session_id), data['qr_token']))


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


def qr_response(record):
    pending = record.status == AttendanceRecord.Status.PENDING
    response = Response({
        'session': StudentSessionSerializer(record.session).data,
        'status': record.status,
        'qr_token': qr.issue(record) if pending else None,
        'expires_in': settings.QR_TOKEN_TTL_SECONDS,
    })
    response['Cache-Control'] = 'no-store'
    return response


class SessionJoinView(CheckInMixin, APIView):
    permission_classes = [IsStudent]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'join'

    def post(self, request):
        data = self.read(JoinSessionSerializer)
        session = Session.objects.open().filter(code=data.pop('code')).select_related('course').first()
        if session is None:
            raise checkin.CheckInError('No open session uses that code.', 404)
        return qr_response(checkin.verify_location(session, request.user, **data))


class StudentCheckInView(CheckInMixin, APIView):
    """GET: has the lecturer scanned me yet? POST: new location, new QR."""

    permission_classes = [IsStudent]
    throttle_scope = 'qr'

    def get_throttles(self):
        return [ScopedRateThrottle()] if self.request.method == 'POST' else []

    def get_record(self, session_id):
        # A record exists only after joining with the code.
        return get_object_or_404(
            AttendanceRecord.objects.select_related('session__course'),
            session_id=session_id, student=self.request.user,
        )

    def get(self, request, session_id):
        record = self.get_record(session_id)
        return Response({'status': record.status, 'is_open': record.session.is_open})

    def post(self, request, session_id):
        data = self.read(CheckInLocationSerializer)
        return qr_response(checkin.verify_location(self.get_record(session_id).session, request.user, **data))


class AttendanceHistoryView(APIView):
    permission_classes = [IsStudent]

    def get(self, request):
        return Response(reports.student_history(request.user))
