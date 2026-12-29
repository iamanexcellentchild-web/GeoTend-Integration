"""Shared helpers for the test suites."""

import random

from django.contrib.auth import get_user_model
from django.core.cache import cache
from rest_framework.test import APIClient

from attendance.models import Session
from attendance.services.checkin import start_session
from courses.models import Course, Enrollment

PASSWORD = 'Lagoon-Bridge-42'
CLASSROOM = {'latitude': 6.5170, 'longitude': 3.3970}
FAR_AWAY = {'latitude': 6.6000, 'longitude': 3.3970}


class Fixtures:
    """Mix into a TestCase. Rate limits are reset before each test."""

    def setUp(self):
        super().setUp()
        cache.clear()

    def make_user(self, name, role='student', status=None, verified=True):
        approved = 'approved' if role == 'teacher' else 'none'
        return get_user_model().objects.create_user(
            username=f'{name}@unilag.edu.ng',
            email=f'{name}@unilag.edu.ng',
            password=PASSWORD,
            first_name=name.title(),
            last_name='Test',
            role=role,
            teacher_status=status or approved,
            matric_or_staff_id=f'ID-{name}',
            department='Computer Engineering',
            is_email_verified=verified,
        )

    def client_for(self, user=None):
        client = APIClient()
        if user:
            client.force_authenticate(user)
        return client

    def make_class(self, *students):
        """A lecturer with one course, enrolled students and an open session."""
        self.teacher = self.make_user('lecturer', 'teacher')
        self.course = Course.objects.create(code='CPE102', title='Lab', lecturer=self.teacher)
        for student in students:
            Enrollment.objects.create(course=self.course, student=student)
        self.session = start_session(self.course, radius_m=50, duration_minutes=60, **CLASSROOM)
        return self.session

    def close_session(self):
        Session.objects.filter(pk=self.session.pk).update(expires_at=self.session.start_time)


def location(place=CLASSROOM, accuracy=10, device='device-aaaaaaaaaaaaaaaa', exact=False, **extra):
    """What a phone sends. Real ones never report quite the same spot twice."""
    shift = 0 if exact else random.uniform(-1e-5, 1e-5)
    return {'latitude': place['latitude'] + shift, 'longitude': place['longitude'],
            'accuracy': accuracy, 'device_id': device, **extra}
