import io
import tempfile
import zipfile

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings

from core.testing import Fixtures

from .models import Material

PDF = b'%PDF-1.7 test'


def pptx(*extra):
    data = io.BytesIO()
    with zipfile.ZipFile(data, 'w') as archive:
        for name in ('[Content_Types].xml', 'ppt/presentation.xml', *extra):
            archive.writestr(name, 'x')
    return data.getvalue()


class CommunicationTests(Fixtures, TestCase):
    def setUp(self):
        super().setUp()
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        override = override_settings(MEDIA_ROOT=folder.name)
        override.enable()
        self.addCleanup(override.disable)
        self.student = self.make_user('student')
        self.outsider = self.make_user('outsider')
        self.make_class(self.student)
        self.other_teacher = self.make_user('other', 'teacher')

    def upload(self, name='notes.pdf', content=PDF, user=None):
        return self.client_for(user or self.teacher).post('/api/materials/', {
            'course_id': self.course.pk, 'title': 'Week 1', 'file': SimpleUploadedFile(name, content),
        }, format='multipart')

    def test_announcements_reach_only_the_course(self):
        url = '/api/announcements/'
        data = {'course_id': self.course.pk, 'title': 'Test on Friday', 'body': 'Bring a pen'}
        self.assertEqual(self.client_for(self.student).post(url, data).status_code, 403)
        self.assertEqual(self.client_for(self.other_teacher).post(url, data).status_code, 404)
        created = self.client_for(self.teacher).post(url, data)
        self.assertEqual(created.status_code, 201)
        self.assertEqual(len(self.client_for(self.student).get(f'{url}?course={self.course.pk}').json()), 1)
        self.assertEqual(self.client_for(self.outsider).get(f'{url}?course={self.course.pk}').json(), [])
        self.assertEqual(self.client_for(self.student).get(f'{url}?course=x').status_code, 400)
        item = f'{url}{created.json()["id"]}/'
        self.assertEqual(self.client_for(self.other_teacher).delete(item).status_code, 404)
        self.assertEqual(self.client_for(self.teacher).delete(item).status_code, 204)

    def test_download_needs_access(self):
        uploaded = self.upload('../../évil "name".pdf')
        self.assertEqual(uploaded.status_code, 201)
        self.assertNotIn('file', uploaded.json())
        url = f'/api/materials/{uploaded.json()["id"]}/download/'
        response = self.client_for(self.student).get(url)
        self.assertEqual(b''.join(response.streaming_content), PDF)
        self.assertTrue(response['Content-Disposition'].startswith('attachment'))
        self.assertEqual(self.client_for(self.outsider).get(url).status_code, 404)
        self.assertEqual(self.client_for().get(url).status_code, 401)
        self.assertRegex(Material.objects.get().file.name, r'^materials/[0-9a-f]{32}\.pdf$')

    def test_only_real_pdf_and_pptx(self):
        self.assertEqual(self.upload('slides.pptx', pptx()).status_code, 201)
        for name, content in (
            ('page.html', b'<script>'), ('fake.pdf', b'<script>'), ('fake.pptx', b'PK nope'),
            ('macro.pptx', pptx('ppt/vbaProject.bin')), ('run.exe', PDF),
        ):
            self.assertEqual(self.upload(name, content).status_code, 400, name)
        with override_settings(MATERIAL_MAX_BYTES=5):
            self.assertEqual(self.upload().status_code, 400)

    def test_who_can_upload_and_delete(self):
        self.assertEqual(self.upload(user=self.student).status_code, 403)
        self.assertEqual(self.upload(user=self.other_teacher).status_code, 404)
        self.upload()
        material = Material.objects.get()
        url = f'/api/materials/{material.pk}/'
        self.assertEqual(self.client_for(self.other_teacher).delete(url).status_code, 404)
        self.assertEqual(self.client_for(self.teacher).delete(url).status_code, 204)
        self.assertFalse(material.file.storage.exists(material.file.name))
