import csv
import io
import threading
from datetime import timedelta
from unittest import mock

from django.db import connection
from django.test import TestCase, TransactionTestCase, skipUnlessDBFeature
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from core.models import AuditEvent
from core.testing import CLASSROOM, FAR_AWAY, Fixtures, location
from courses.models import Course, Enrollment

from .models import AttendanceRecord, Session
from .services.checkin import start_session
from .services.location import forget_old_locations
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
        user = user or self.student
        kwargs.setdefault('device', f'device-{user.pk:012}')
        return self.client_for(user).post(
            f'{SESSIONS}join/', {**location(**kwargs), 'code': code or self.session.code}, format='json'
        )

    def record(self, user=None):
        return AttendanceRecord.objects.get(session=self.session, student=user or self.student)


class SessionTests(AttendanceTestCase):
    def create(self, user, **changes):
        course, _ = Course.objects.get_or_create(code='NEW1', lecturer=self.teacher)
        return self.client_for(user).post(
            SESSIONS, {'course_id': course.pk, **CLASSROOM, **changes}, format='json')

    def test_lecturer_starts_session_with_server_code(self):
        response = self.create(self.teacher, code='MINE')
        self.assertEqual(response.status_code, 201)
        self.assertRegex(response.json()['code'], r'^[A-Z2-9]{6}$')

    def test_who_cannot_start_a_session(self):
        self.assertEqual(self.create(self.student).status_code, 403)
        self.assertEqual(self.create(self.other_teacher).status_code, 404)

    def test_limits(self):
        for bad in ({'radius_m': 5000}, {'radius_m': 1}, {'duration_minutes': 9999},
                    {'latitude': 'nan'}, {'latitude': 91}):
            self.assertEqual(self.create(self.teacher, **bad).status_code, 400, bad)

    def test_one_open_session_per_course(self):
        response = self.client_for(self.teacher).post(
            SESSIONS, {'course_id': self.course.pk, **CLASSROOM}, format='json')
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
        for action in ('end/', 'mark/'):
            data = {'student_id': self.student.pk, 'reason': 'test'}
            self.assertEqual(self.client_for(self.other_teacher).post(self.url + action, data).status_code, 404)
            self.assertEqual(self.client_for(self.student).post(self.url + action, data).status_code, 403)


class CheckInTests(AttendanceTestCase):
    def test_code_and_location_mark_the_student_present(self):
        response = self.join(code=self.session.code.lower())
        self.assertEqual((response.status_code, response.json()['status']), (200, 'present'))
        self.assertNotIn('code', response.json()['session'])
        self.assertEqual(self.record().method, 'qr')

    def test_checking_in_again_changes_nothing(self):
        self.join()
        first = self.record().marked_at
        self.assertEqual(self.join(place=FAR_AWAY).json()['status'], 'present')
        self.assertEqual(self.record().marked_at, first)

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
        self.assertEqual(self.record().status, 'rejected')

    def test_student_just_outside_can_walk_in(self):
        self.assertEqual(self.join(place={**CLASSROOM, 'latitude': CLASSROOM['latitude'] + .002}).status_code, 403)
        self.assertEqual(self.join().status_code, 200)

    def test_weak_gps_counts_in_the_students_favour_up_to_a_limit(self):
        about_80_m_away = {**CLASSROOM, 'latitude': CLASSROOM['latitude'] + .00072}
        about_120_m_away = {**CLASSROOM, 'latitude': CLASSROOM['latitude'] + .00108}
        self.assertEqual(self.join(place=about_80_m_away, accuracy=10).status_code, 403)
        self.assertEqual(self.join(place=about_120_m_away, accuracy=100).status_code, 403)
        self.assertEqual(self.join(place=about_80_m_away, accuracy=40).status_code, 200)

    def test_incomplete_profile_cannot_join(self):
        type(self.student).objects.filter(pk=self.student.pk).update(department='')
        self.student.refresh_from_db()
        self.assertEqual(self.join().status_code, 403)

    def test_must_be_enrolled(self):
        self.assertEqual(self.join(self.outsider).status_code, 403)
        self.assertFalse(AttendanceRecord.objects.exists())

    def test_teacher_cannot_join(self):
        self.assertEqual(self.join(self.teacher).status_code, 403)

    def test_guessing_join_codes_is_throttled(self):
        codes = [self.join(code='WRONG1').status_code for _ in range(21)]
        self.assertEqual(codes, [404] * 20 + [429])


class ClassCodeTests(AttendanceTestCase):
    def age_code(self, minutes):
        Session.objects.update(code_changed_at=timezone.now() - timedelta(minutes=minutes))

    def shown(self):
        return self.client_for(self.teacher).get(self.url).json()['session']['code']

    def test_code_stays_for_thirty_minutes_then_changes(self):
        old = self.session.code
        self.age_code(29)
        self.assertEqual(self.shown(), old)
        self.age_code(31)
        new = self.shown()
        self.assertNotEqual(new, old)
        self.assertEqual(self.shown(), new)
        self.assertEqual(self.join(code=old).status_code, 404)
        self.assertEqual(self.join(code=new).status_code, 200)

    def test_old_code_dies_even_if_the_lecturer_page_is_closed(self):
        self.age_code(31)
        self.assertEqual(self.join().status_code, 404)
        self.assertFalse(AttendanceRecord.objects.exists())

    def test_ended_and_expired_sessions_refuse_everyone(self):
        self.close_session()
        self.assertEqual(self.join().status_code, 404)
        Session.objects.update(expires_at=timezone.now() + timedelta(hours=1))
        self.assertFalse(self.client_for(self.teacher).post(self.url + 'end/').json()['is_open'])
        self.assertEqual(self.join().status_code, 404)

    def test_lecturer_can_put_the_class_somewhere_else(self):
        course = Course.objects.create(code='FAR', lecturer=self.teacher)
        Enrollment.objects.create(course=course, student=self.student)
        code = self.client_for(self.teacher).post(
            SESSIONS, {'course_id': course.pk, **FAR_AWAY}, format='json').json()['code']
        self.assertEqual(self.join(code=code, place=FAR_AWAY).status_code, 200)


class PlaceTests(AttendanceTestCase):
    def test_place_is_saved_only_when_asked_and_only_for_the_lecturer(self):
        self.close_session()
        teacher = self.client_for(self.teacher)
        place = lambda user: self.client_for(user).get('/api/courses/').json()[0].get('place')
        data = {'course_id': self.course.pk, **CLASSROOM, 'radius_m': 80}
        teacher.post(SESSIONS, data, format='json')
        self.assertIsNone(place(self.teacher))
        Session.objects.update(status='ended')
        teacher.post(SESSIONS, {**data, 'save_place': True}, format='json')
        self.assertEqual(place(self.teacher), {**CLASSROOM, 'radius_m': 80})
        self.assertNotIn('place', self.client_for(self.student).get('/api/courses/').json()[0])

    def expand(self, url, *targets):
        with mock.patch('attendance.services.maps.http.client.HTTPSConnection') as connection:
            connection.return_value.getresponse.return_value.getheader.side_effect = targets
            response = self.client_for(self.teacher).post('/api/attendance/map-link/', {'url': url}, format='json')
        return response, connection

    def test_short_map_link_is_opened(self):
        full = 'https://www.google.com/maps/place/Hall/@6.5,3.3,17z'
        response, _ = self.expand('https://maps.app.goo.gl/abc', full)
        self.assertEqual(response.json(), {'url': full})

    def test_map_links_cannot_reach_other_servers(self):
        for url in ('http://maps.app.goo.gl/a', 'https://169.254.169.254/latest', 'https://maps.app.goo.gl:8443/a',
                    'https://maps.app.goo.gl@evil.example/a', 'https://evil.example/maps'):
            response, connection = self.expand(url)
            self.assertEqual(response.status_code, 400, url)
            connection.assert_not_called()
        response, connection = self.expand('https://maps.app.goo.gl/a', 'http://localhost/admin')
        self.assertEqual((response.status_code, connection.call_count), (400, 1))

    def test_students_cannot_open_map_links(self):
        response = self.client_for(self.student).post('/api/attendance/map-link/', {'url': 'https://goo.gl/a'})
        self.assertEqual(response.status_code, 403)


class CheatingTests(AttendanceTestCase):
    def refused(self, reason, **kwargs):
        response = self.join(**kwargs)
        self.assertEqual(response.status_code, 403)
        self.assertEqual((self.record().status, self.record().flags), ('rejected', [reason]))

    def test_second_student_on_the_same_phone_is_rejected(self):
        phone = 'device-shared-phone'
        self.assertEqual(self.join(self.classmate, device=phone).status_code, 200)
        self.refused('shared_device', device=phone)
        self.assertEqual(self.record(self.classmate).status, 'present')
        self.assertEqual(self.join().status_code, 200)  # with their own phone

    def test_replaced_gps_is_rejected_for_good(self):
        self.refused('fake_location', tampered=True)
        self.assertEqual(self.join().status_code, 403)
        self.assertIsNone(self.record().latitude)

    def test_impossibly_exact_gps_is_rejected(self):
        self.refused('fake_location', accuracy=0)

    def test_trying_from_home_then_faking_the_classroom_is_rejected(self):
        self.join(place=FAR_AWAY)
        self.refused('impossible_travel')
        self.assertEqual(self.join().status_code, 403)

    def test_travelling_to_class_normally_is_fine(self):
        self.join(place=FAR_AWAY)
        AttendanceRecord.objects.update(located_at=timezone.now() - timedelta(minutes=30))
        self.assertEqual(self.join().status_code, 200)

    def test_impossible_travel_since_another_class(self):
        old = Session.objects.create(course=self.course, code='OLD', status='ended',
                                     expires_at=timezone.now(), **CLASSROOM)
        AttendanceRecord.objects.create(
            session=old, student=self.student, latitude=9.05, longitude=7.49,
            located_at=timezone.now() - timedelta(minutes=30))
        self.refused('impossible_travel')

    def test_weak_location_can_be_tried_again(self):
        self.refused('low_gps_accuracy', accuracy=500)
        self.assertEqual(self.join().status_code, 200)

    def test_weak_location_does_not_hide_a_jump(self):
        self.join(place=FAR_AWAY)
        self.join(accuracy=9000)
        self.refused('impossible_travel')

    def test_classmates_can_share_exactly_the_same_location(self):
        for student in (self.classmate, self.student):
            self.assertEqual(self.join(student).json()['status'], 'present')
        self.assertEqual(self.record().flags, [])

    def test_lecturer_can_overrule_a_rejection(self):
        phone = 'device-shared-phone'
        self.join(self.classmate, device=phone)
        self.join(device=phone)
        url = f'/api/attendance/records/{self.record().pk}/review/'
        data = {'decision': 'present', 'reason': 'Borrowed a phone, seen in class'}
        self.assertEqual(self.client_for(self.teacher).post(url, data).json()['status'], 'present')


class OldLocationTests(AttendanceTestCase):
    def age(self, days):
        AttendanceRecord.objects.update(created_at=timezone.now() - timedelta(days=days))

    def test_location_is_erased_but_the_result_stays(self):
        self.join()
        self.join(self.classmate, tampered=True)  # refused, so only the phone's id was kept
        before = self.record()
        self.age(29)
        self.assertEqual(forget_old_locations(), 0)
        self.age(31)
        self.assertEqual(forget_old_locations(), 2)
        self.assertEqual(forget_old_locations(), 0)
        after = self.record()
        self.assertEqual((after.latitude, after.longitude, after.accuracy_m, after.located_at, after.device_id),
                         (None, None, None, None, ''))
        self.assertEqual((after.status, after.method, after.marked_at, after.distance_m),
                         ('present', 'qr', before.marked_at, before.distance_m))
        self.assertEqual(self.record(self.classmate).status, 'rejected')

    def test_students_can_check_in_after_their_old_location_is_erased(self):
        self.join()
        self.age(31)
        forget_old_locations()
        self.close_session()
        course = Course.objects.create(code='NEXT1', lecturer=self.teacher)
        Enrollment.objects.create(course=course, student=self.student)
        self.session = start_session(course, radius_m=50, duration_minutes=60, **CLASSROOM)
        self.assertEqual(self.join().status_code, 200)


class DecisionTests(AttendanceTestCase):
    def test_lecturer_decision_is_final_and_audited(self):
        self.join()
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
        self.join()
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


class CourseReportTests(AttendanceTestCase):
    def setUp(self):
        super().setUp()
        self.session.delete()
        now = timezone.now()
        Enrollment.objects.filter(student=self.student).update(enrolled_at=now - timedelta(days=100))
        Enrollment.objects.filter(student=self.classmate).update(enrolled_at=now - timedelta(days=15))
        # Four classes; the student misses the last, the classmate enrolled for the last two.
        self.first = self.held(40, self.student)
        self.held(30, self.student)
        self.held(10, self.student, self.classmate)
        self.held(5, self.classmate)
        self.report = f'/api/attendance/courses/{self.course.pk}/report/'

    def held(self, days_ago, *present):
        start = timezone.now() - timedelta(days=days_ago)
        session = Session.objects.create(
            course=self.course, code=f'D{days_ago}', status='ended', expires_at=start, end_time=start, **CLASSROOM)
        Session.objects.filter(pk=session.pk).update(start_time=start)
        for student in present:
            AttendanceRecord.objects.create(session=session, student=student, status='present', method='qr')
        return session

    def rows(self, **query):
        data = self.client_for(self.teacher).get(self.report, query).json()
        return data['classes'], {row['name']: (row['attended'], row['held'], row['percentage']) for row in data['students']}

    def test_totals_start_when_the_student_enrolled(self):
        self.assertEqual(self.rows(), (4, {'Student Test': (3, 4, 75.0), 'Classmate Test': (2, 2, 100.0)}))

    def test_open_and_empty_sessions_are_not_counted(self):
        self.held(3)
        Session.objects.create(
            course=self.course, code='OPEN22', expires_at=timezone.now() + timedelta(hours=1), **CLASSROOM)
        self.assertEqual(self.rows()[0], 4)
        AttendanceRecord.objects.create(session=Session.objects.get(code='OPEN22'), student=self.student, status='present')
        self.assertEqual(self.rows()[0], 4)

    def test_rejected_is_not_attended(self):
        AttendanceRecord.objects.filter(session=self.first, student=self.student).update(status='rejected')
        AttendanceRecord.objects.create(session=self.first, student=self.outsider, status='present')
        self.assertEqual(self.rows()[1]['Student Test'], (2, 4, 50.0))

    def test_dates_limit_the_classes(self):
        start = timezone.localdate() - timedelta(days=12)
        self.assertEqual(self.rows(start=start)[1]['Student Test'], (1, 2, 50.0))
        self.assertEqual(self.rows(end=start)[1], {'Student Test': (2, 2, 100.0), 'Classmate Test': (0, 0, None)})
        self.assertEqual(self.client_for(self.teacher).get(self.report, {'start': 'soon'}).status_code, 400)

    def test_csv(self):
        response = self.client_for(self.teacher).get(f'{self.report}export/', {'required': 80})
        rows = list(csv.reader(io.StringIO(response.content.decode('utf-8-sig'))))
        self.assertEqual(rows[0][:7], ['Name', 'Matric number', 'Department', 'Attended', 'Classes held', 'Percentage', 'Reached 80%'])
        self.assertEqual(rows[1][3:], ['2', '2', '100.0', 'Yes', 'not enrolled', 'not enrolled', 'present', 'present'])
        self.assertEqual(rows[2][3:], ['3', '4', '75.0', 'No', 'present', 'present', 'present', 'absent'])
        self.assertTrue(AuditEvent.objects.filter(action='course_report_exported').exists())

    def test_only_the_lecturer_can_open_it(self):
        for page in (self.report, f'{self.report}export/'):
            self.assertEqual(self.client_for(self.other_teacher).get(page).status_code, 404)
            self.assertEqual(self.client_for(self.student).get(page).status_code, 403)
            self.assertEqual(self.client_for().get(page).status_code, 401)

    def test_more_classes_need_no_extra_queries(self):
        def count():
            with CaptureQueriesContext(connection) as queries:
                self.client_for(self.teacher).get(self.report)
            return len(queries)
        before = count()
        for days in range(20, 26):
            self.held(days, self.student)
        self.assertEqual(count(), before)


class SimultaneousTests(Fixtures, TransactionTestCase):
    """SQLite has no row locks, so these only run on PostgreSQL."""

    def together(self, action):
        results, start = [], threading.Barrier(6)

        def run():
            try:
                start.wait()
                results.append(action())
            finally:
                connection.close()

        threads = [threading.Thread(target=run) for _ in range(6)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        return results

    @skipUnlessDBFeature('has_select_for_update')
    def test_check_ins_at_once_make_one_record(self):
        student = self.make_user('student')
        self.make_class(student)
        data = {**location(), 'code': self.session.code}
        statuses = self.together(
            lambda: self.client_for(student).post(f'{SESSIONS}join/', data, format='json').status_code)
        self.assertEqual(statuses, [200] * 6)
        self.assertEqual(AttendanceRecord.objects.get().status, 'present')

    @skipUnlessDBFeature('has_select_for_update')
    def test_one_phone_cannot_check_in_two_students_at_once(self):
        students = [self.make_user(f'student{number}') for number in range(6)]
        self.make_class(*students)
        waiting = list(students)
        statuses = self.together(lambda: self.client_for(waiting.pop()).post(
            f'{SESSIONS}join/', {**location(), 'code': self.session.code}, format='json').status_code)
        self.assertEqual(sorted(statuses), [200] + [403] * 5)
        self.assertEqual(AttendanceRecord.objects.filter(status='present').count(), 1)

    @skipUnlessDBFeature('has_select_for_update')
    def test_requests_at_the_changeover_make_one_new_code(self):
        self.make_class()
        Session.objects.update(code_changed_at=timezone.now() - timedelta(minutes=31))
        url = f'{SESSIONS}{self.session.pk}/'
        codes = self.together(lambda: self.client_for(self.teacher).get(url).json()['session']['code'])
        self.assertEqual(len(set(codes)), 1)
        self.assertNotEqual(codes[0], self.session.code)
