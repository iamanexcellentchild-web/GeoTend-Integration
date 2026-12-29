import csv
import io
import threading
from datetime import timedelta

from django.db import connection
from django.test import TestCase, TransactionTestCase, override_settings, skipUnlessDBFeature
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from core.models import AuditEvent
from core.testing import CLASSROOM, FAR_AWAY, Fixtures, location
from courses.models import Course, Enrollment

from .models import AttendanceRecord, Session
from .services import checkin
from .services.reports import safe_cell

SESSIONS = '/api/attendance/sessions/'


class AttendanceTestCase(Fixtures, TestCase):
    def setUp(self):
        super().setUp()
        self.student = self.make_user('student')
        self.classmate = self.make_user('classmate')
        self.outsider = self.make_user('outsider')
        self.make_class(self.student, self.classmate)
        self.other_teacher = self.make_user('other', 'teacher')
        self.url = f'{SESSIONS}{self.session.pk}/'

    def join(self, user=None, code=None, **kwargs):
        return self.client_for(user or self.student).post(
            f'{SESSIONS}join/', {**location(**kwargs), 'code': code or self.session.code}, format='json'
        )

    def scan(self, token, teacher=None, session=None):
        url = f'{SESSIONS}{(session or self.session).pk}/scan/'
        return self.client_for(teacher or self.teacher).post(url, {'qr_token': token}, format='json')

    def record(self, user=None):
        return AttendanceRecord.objects.get(session=self.session, student=user or self.student)


class SessionTests(AttendanceTestCase):
    def create(self, user, **changes):
        course, _ = Course.objects.get_or_create(code='NEW1', lecturer=self.teacher)
        return self.client_for(user).post(
            SESSIONS, {'course_id': course.pk, 'accuracy': 10, **CLASSROOM, **changes}, format='json')

    def test_lecturer_starts_session_with_server_code(self):
        response = self.create(self.teacher, code='MINE')
        self.assertEqual(response.status_code, 201)
        self.assertRegex(response.json()['code'], r'^[A-Z2-9]{6}$')

    def test_who_cannot_start_a_session(self):
        self.assertEqual(self.create(self.student).status_code, 403)
        self.assertEqual(self.create(self.other_teacher).status_code, 404)

    def test_limits(self):
        for bad in ({'radius_m': 5000}, {'radius_m': 1}, {'duration_minutes': 9999}, {'accuracy': 900},
                    {'latitude': 'nan'}, {'latitude': 91}):
            self.assertEqual(self.create(self.teacher, **bad).status_code, 400, bad)

    def test_one_open_session_per_course(self):
        response = self.client_for(self.teacher).post(
            SESSIONS, {'course_id': self.course.pk, 'accuracy': 10, **CLASSROOM}, format='json')
        self.assertEqual(response.status_code, 409)

    def test_students_see_only_their_sessions_without_secrets(self):
        listed = self.client_for(self.student).get(SESSIONS).json()
        self.assertEqual(len(listed), 1)
        self.assertFalse({'code', 'latitude', 'longitude', 'radius_m'} & set(listed[0]))
        self.assertEqual(self.client_for(self.outsider).get(SESSIONS).json(), [])

    def test_lecturer_pages_are_private(self):
        for page in ('', 'export/'):
            self.assertEqual(self.client_for(self.teacher).get(self.url + page).status_code, 200, page)
            self.assertEqual(self.client_for(self.other_teacher).get(self.url + page).status_code, 404, page)
            self.assertEqual(self.client_for(self.student).get(self.url + page).status_code, 403, page)
            self.assertEqual(self.client_for().get(self.url + page).status_code, 401, page)
        for action in ('end/', 'mark/', 'scan/'):
            data = {'student_id': self.student.pk, 'reason': 'test', 'qr_token': 'x'}
            self.assertEqual(self.client_for(self.other_teacher).post(self.url + action, data).status_code, 404)
            self.assertEqual(self.client_for(self.student).post(self.url + action, data).status_code, 403)


class CheckInTests(AttendanceTestCase):
    def test_full_check_in(self):
        joined = self.join(code=self.session.code.lower())
        self.assertEqual(joined.status_code, 200)
        self.assertEqual(self.record().status, 'pending')
        scanned = self.scan(joined.json()['qr_token'])
        self.assertEqual(scanned.status_code, 200)
        self.assertEqual((scanned.json()['name'], scanned.json()['status']), ('Student Test', 'present'))
        mine = self.client_for(self.student).get(self.url + 'check-in/').json()
        self.assertEqual(mine['status'], 'present')

    def test_location_is_required_and_must_be_real_numbers(self):
        client = self.client_for(self.student)
        good = {**location(), 'code': self.session.code}
        for field in ('latitude', 'longitude', 'accuracy', 'device_id'):
            data = {key: value for key, value in good.items() if key != field}
            self.assertEqual(client.post(f'{SESSIONS}join/', data, format='json').status_code, 400, field)
        for bad in ('nan', 'inf', None, 200):
            data = {**good, 'latitude': bad}
            self.assertEqual(client.post(f'{SESSIONS}join/', data, format='json').status_code, 400, bad)

    def test_outside_geofence_is_refused_and_recorded(self):
        response = self.join(place=FAR_AWAY)
        self.assertEqual(response.status_code, 403)
        self.assertNotIn('qr_token', response.json())
        self.assertEqual(self.record().status, 'rejected')
        self.assertEqual(self.join().status_code, 200)  # walked into class

    def test_leaving_the_area_cancels_the_current_qr(self):
        token = self.join().json()['qr_token']
        self.assertEqual(self.client_for(self.student).post(
            self.url + 'check-in/', location(FAR_AWAY), format='json').status_code, 403)
        self.assertEqual(self.scan(token).status_code, 403)

    def test_must_be_enrolled(self):
        self.assertEqual(self.join(self.outsider).status_code, 403)
        self.assertFalse(AttendanceRecord.objects.exists())

    def test_removed_student_cannot_be_scanned(self):
        token = self.join().json()['qr_token']
        Enrollment.objects.filter(student=self.student).delete()
        self.assertEqual(self.scan(token).status_code, 403)

    def test_cannot_skip_the_join_code(self):
        response = self.client_for(self.student).post(self.url + 'check-in/', location(), format='json')
        self.assertEqual(response.status_code, 404)

    def test_teacher_cannot_join(self):
        self.assertEqual(self.join(self.teacher).status_code, 403)

    def test_guessing_join_codes_is_throttled(self):
        codes = [self.join(code='WRONG1').status_code for _ in range(21)]
        self.assertEqual(codes, [404] * 20 + [429])


class ScanTests(AttendanceTestCase):
    def test_expired_and_altered_codes(self):
        token = self.join().json()['qr_token']
        with override_settings(QR_TOKEN_TTL_SECONDS=-1):
            self.assertIn('expired', self.scan(token).json()['detail'])
        for bad in (token[:-2] + 'zz', 'rubbish', 'a:b:c'):
            self.assertEqual(self.scan(bad).status_code, 400)
        with override_settings(QR_SIGNING_KEY='another-key'):
            self.assertEqual(self.scan(token).status_code, 400)
        self.assertEqual(self.record().status, 'pending')

    def test_student_cannot_scan_their_own_code(self):
        self.assertEqual(self.scan(self.join().json()['qr_token'], self.student).status_code, 403)

    def test_other_lecturer_and_other_session(self):
        token = self.join().json()['qr_token']
        self.assertEqual(self.scan(token, self.other_teacher).status_code, 404)
        course = Course.objects.create(code='OTHER', lecturer=self.other_teacher)
        other = checkin.start_session(course, radius_m=50, duration_minutes=60, **CLASSROOM)
        self.assertEqual(self.scan(token, self.other_teacher, other).status_code, 400)

    def test_second_scan_is_refused(self):
        token = self.join().json()['qr_token']
        self.scan(token)
        self.assertEqual(self.scan(token).status_code, 409)
        self.assertIsNone(self.join().json()['qr_token'])

    def test_ended_and_expired_sessions_refuse_everything(self):
        token = self.join().json()['qr_token']
        self.close_session()
        self.assertEqual(self.scan(token).status_code, 409)
        self.assertEqual(self.join().status_code, 404)
        Session.objects.update(expires_at=timezone.now() + timedelta(hours=1))
        self.assertFalse(self.client_for(self.teacher).post(self.url + 'end/').json()['is_open'])
        self.assertEqual(self.scan(token).status_code, 409)


class FlagTests(AttendanceTestCase):
    def check_in(self, **kwargs):
        return self.scan(self.join(**kwargs).json()['qr_token']).json()

    def test_poor_accuracy(self):
        self.assertEqual(self.check_in(accuracy=500)['flags'], ['low_gps_accuracy'])

    def test_shared_device(self):
        self.join(self.classmate)
        self.assertEqual(self.check_in()['flags'], ['shared_device'])

    def test_impossible_travel(self):
        old = Session.objects.create(course=self.course, code='OLD', status='ended',
                                     expires_at=timezone.now(), **CLASSROOM)
        AttendanceRecord.objects.create(
            session=old, student=self.student, latitude=9.05, longitude=7.49,
            located_at=timezone.now() - timedelta(minutes=30))
        self.assertEqual(self.check_in()['flags'], ['impossible_travel'])

    def test_lecturer_decision_is_final_and_audited(self):
        self.check_in(accuracy=500)
        url = f'/api/attendance/records/{self.record().pk}/review/'
        data = {'decision': 'rejected', 'reason': 'Not in the room'}
        self.assertEqual(self.client_for(self.other_teacher).post(url, data).status_code, 404)
        self.assertEqual(self.client_for(self.teacher).post(url, {'decision': 'rejected'}).status_code, 400)
        self.assertEqual(self.client_for(self.teacher).post(url, data).json()['status'], 'rejected')
        self.assertEqual(self.join().status_code, 403)
        self.assertEqual(AuditEvent.objects.get().detail['reason'], 'Not in the room')

    def test_manual_marking(self):
        client = self.client_for(self.teacher)
        data = {'student_id': self.student.pk, 'reason': 'Phone battery died'}
        self.assertEqual(client.post(self.url + 'mark/', {'student_id': self.student.pk}).status_code, 400)
        self.assertEqual(client.post(self.url + 'mark/', {**data, 'student_id': self.outsider.pk}).status_code, 404)
        self.assertEqual(client.post(self.url + 'mark/', data).json()['status'], 'present')
        self.assertEqual(self.record().method, 'manual')


class ReportTests(AttendanceTestCase):
    def test_absence_comes_from_enrolment(self):
        self.scan(self.join().json()['qr_token'])
        self.client_for(self.teacher).post(self.url + 'end/')
        late = self.make_user('late')
        Enrollment.objects.create(course=self.course, student=late)
        data = self.client_for(self.teacher).get(self.url).json()
        summary = data['summary']
        self.assertEqual(
            (summary['expected'], summary['present'], summary['absent'], summary['attendance_rate']), (2, 1, 1, 50))
        self.assertEqual([row['status'] for row in data['students']], ['absent', 'present'])
        statuses = [self.client_for(user).get('/api/attendance/history/').json()
                    for user in (self.student, self.classmate, late)]
        self.assertEqual([[row['status'] for row in rows] for rows in statuses], [['present'], ['absent'], []])

    def test_big_classes_need_no_extra_queries(self):
        client = self.client_for(self.teacher)
        with CaptureQueriesContext(connection) as small:
            client.get(self.url)
        expected = len(small)
        for number in range(20):
            user = self.make_user(f'extra{number}')
            Enrollment.objects.create(course=self.course, student=user)
            self.join(user)
        with self.assertNumQueries(expected):
            self.assertEqual(len(client.get(self.url).json()['students']), 22)

    def test_csv_has_one_safe_row_per_student(self):
        self.student.first_name = '=HYPERLINK("http://evil")'
        self.student.save()
        response = self.client_for(self.teacher).get(self.url + 'export/')
        rows = list(csv.reader(io.StringIO(response.content.decode('utf-8-sig'))))
        self.assertEqual(len(rows), 3)
        self.assertFalse(any(cell.startswith('=') for row in rows for cell in row))

    def test_safe_cell(self):
        for value in ('=1', '+1', '-1', '@a', ' =1', '\t=1'):
            self.assertTrue(safe_cell(value).startswith("'"))
        self.assertEqual((safe_cell('Ada'), safe_cell(None)), ('Ada', ''))


class SimultaneousScanTests(Fixtures, TransactionTestCase):
    """SQLite has no row locks, so this one only runs on PostgreSQL."""

    @skipUnlessDBFeature('has_select_for_update')
    def test_only_one_of_many_simultaneous_scans_wins(self):
        student = self.make_user('student')
        self.make_class(student)
        joined = self.client_for(student).post(
            f'{SESSIONS}join/', {**location(), 'code': self.session.code}, format='json')
        results, start = [], threading.Barrier(6)

        def scan():
            try:
                start.wait()
                results.append(self.client_for(self.teacher).post(
                    f'{SESSIONS}{self.session.pk}/scan/', {'qr_token': joined.json()['qr_token']}, format='json'
                ).status_code)
            finally:
                connection.close()

        threads = [threading.Thread(target=scan) for _ in range(6)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        self.assertEqual(sorted(results), [200] + [409] * 5)
