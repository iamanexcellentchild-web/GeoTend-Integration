from django.test import TestCase

from core.testing import Fixtures

from .models import Course


class CourseTests(Fixtures, TestCase):
    def setUp(self):
        super().setUp()
        self.student = self.make_user('student')
        self.teacher = self.make_user('lecturer', 'teacher')
        self.other = self.make_user('other', 'teacher')

    def test_create_enrol_and_remove(self):
        teacher, student = self.client_for(self.teacher), self.client_for(self.student)
        created = teacher.post('/api/courses/', {'code': 'cpe 102', 'title': 'Lab'})
        self.assertEqual((created.status_code, created.json()['code']), (201, 'CPE 102'))
        self.assertEqual(teacher.post('/api/courses/', {'code': 'CPE 102'}).status_code, 400)

        code = created.json()['enrol_code'].lower()
        self.assertEqual(student.post('/api/courses/enrol/', {'enrol_code': code}).status_code, 201)
        self.assertEqual(student.post('/api/courses/enrol/', {'enrol_code': code}).status_code, 200)
        self.assertEqual(teacher.get('/api/courses/').json()[0]['student_count'], 1)

        url = f'/api/courses/{created.json()["id"]}/students/'
        self.assertEqual(teacher.get(url).json()[0]['id'], self.student.pk)
        self.assertEqual(teacher.delete(f'{url}{self.student.pk}/').status_code, 204)
        self.assertEqual(student.get('/api/courses/').json(), [])

    def test_students_never_see_the_enrol_code(self):
        course = Course.objects.create(code='A', lecturer=self.teacher)
        course.enrollments.create(student=self.student)
        self.assertNotIn('enrol_code', self.client_for(self.student).get('/api/courses/').json()[0])

    def test_access_is_limited_to_the_right_people(self):
        course = Course.objects.create(code='A', lecturer=self.teacher)
        url = f'/api/courses/{course.pk}/students/'
        self.assertEqual(self.client_for().get('/api/courses/').status_code, 401)
        self.assertEqual(self.client_for(self.student).post('/api/courses/', {'code': 'B'}).status_code, 403)
        self.assertEqual(self.client_for(self.student).get(url).status_code, 403)
        self.assertEqual(self.client_for(self.other).get(url).status_code, 404)
        self.assertEqual(self.client_for(self.other).get('/api/courses/').json(), [])
        self.assertEqual(self.client_for(self.teacher).post('/api/courses/enrol/', {}).status_code, 403)
