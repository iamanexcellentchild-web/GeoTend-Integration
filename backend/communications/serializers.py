from pathlib import PurePath

from rest_framework import serializers

from .models import Announcement, Material
from .validators import check_material


class AnnouncementSerializer(serializers.ModelSerializer):
    course_id = serializers.IntegerField()
    course_code = serializers.CharField(source='course.code', read_only=True)
    author_name = serializers.CharField(source='author.display_name', read_only=True)

    class Meta:
        model = Announcement
        fields = ['id', 'course_id', 'course_code', 'title', 'body', 'author_name', 'created_at']


class MaterialSerializer(serializers.ModelSerializer):
    course_id = serializers.IntegerField()
    course_code = serializers.CharField(source='course.code', read_only=True)
    file = serializers.FileField(write_only=True)

    class Meta:
        model = Material
        fields = ['id', 'course_id', 'course_code', 'title', 'kind', 'file', 'original_name', 'size', 'created_at']
        read_only_fields = ['kind', 'original_name', 'size']

    def validate(self, attrs):
        upload = attrs['file']
        try:
            attrs['kind'] = check_material(upload)
        except serializers.ValidationError as error:
            raise serializers.ValidationError({'file': error.detail})
        attrs['original_name'] = f'{PurePath(upload.name).stem[:140]}.{attrs["kind"]}'
        attrs['size'] = upload.size
        return attrs
