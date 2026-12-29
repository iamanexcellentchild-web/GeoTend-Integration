from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from core import audit
from core.permissions import HasAppRole, IsApprovedTeacher, RoleByMethodMixin
from courses.access import owned_course, visible_courses

from .models import Announcement, Material
from .serializers import AnnouncementSerializer, MaterialSerializer


class CourseItemsView(RoleByMethodMixin, APIView):
    """List what the user's courses contain; lecturers add to their own."""

    model = None
    serializer_class = None
    person_field = None

    def get(self, request):
        items = self.model.objects.filter(course__in=visible_courses(request.user)).select_related(
            'course', self.person_field
        )
        course_id = request.query_params.get('course')
        if course_id:
            if not course_id.isdecimal():
                raise ValidationError({'course': 'Must be a number.'})
            items = items.filter(course_id=course_id)
        return Response(self.serializer_class(items[:100], many=True).data)

    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        course = owned_course(request.user, serializer.validated_data.pop('course_id'))
        serializer.save(course=course, **{self.person_field: request.user})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class AnnouncementListView(CourseItemsView):
    model = Announcement
    serializer_class = AnnouncementSerializer
    person_field = 'author'


class MaterialListView(CourseItemsView):
    model = Material
    serializer_class = MaterialSerializer
    person_field = 'uploaded_by'
    parser_classes = [MultiPartParser]
    throttle_scope = 'upload'

    def get_throttles(self):
        return [ScopedRateThrottle()] if self.request.method == 'POST' else []


class AnnouncementDetailView(APIView):
    permission_classes = [IsApprovedTeacher]

    def delete(self, request, pk):
        get_object_or_404(Announcement, pk=pk, course__lecturer=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MaterialDetailView(APIView):
    permission_classes = [IsApprovedTeacher]

    def delete(self, request, pk):
        material = get_object_or_404(Material, pk=pk, course__lecturer=request.user)
        audit.record(request.user, 'material_deleted', material, name=material.original_name)
        stored = material.file
        material.delete()
        stored.delete(save=False)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MaterialDownloadView(APIView):
    permission_classes = [HasAppRole]

    def get(self, request, pk):
        material = get_object_or_404(Material, pk=pk, course__in=visible_courses(request.user))
        response = FileResponse(
            material.file.open('rb'),
            as_attachment=True,
            filename=material.original_name,
            content_type='application/octet-stream',
        )
        response['Cache-Control'] = 'private, no-store'
        return response
