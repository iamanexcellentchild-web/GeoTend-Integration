import re
from datetime import timedelta
from unittest import mock

from django.conf import settings
from django.contrib.admin.sites import site
from django.contrib.auth import get_user_model
from django.core import mail
from django.test import TestCase
from django.utils import timezone

from core.models import AuditEvent
from core.testing import PASSWORD, Fixtures

from .models import EmailCode

User = get_user_model()
APP = {'HTTP_X_GEOTEND_APP': '1'}


def last_code():
    return re.search(r'\b\d{6}\b', mail.outbox[-1].body).group()


class AccountTestCase(Fixtures, TestCase):
    def post(self, path, data=None, client=None, **headers):
        return (client or self.client_for()).post(f'/api/auth/{path}/', data or {}, format='json', **headers)

    def register(self, **changes):
        return self.post('register', {
            'email': 'ada@live.unilag.edu.ng', 'password': PASSWORD, 'first_name': 'Ada', 'last_name': 'Obi',
            'matric_or_staff_id': '230408001', 'department': 'Computer Engineering', 'role': 'student', **changes,
        })

    def verify(self, code, email='ada@live.unilag.edu.ng', password=PASSWORD):
        return self.post('verify-email', {'email': email, 'password': password, 'code': code})


class RegistrationTests(AccountTestCase):
    def test_register_verify_and_sign_in(self):
        self.assertEqual(self.register(email='Ada@LIVE.unilag.edu.ng').status_code, 201)
        login = {'email': 'ADA@live.unilag.edu.ng', 'password': PASSWORD}
        blocked = self.post('login', login)
        self.assertEqual((blocked.status_code, blocked.json()['code']), (403, 'email_not_verified'))
        response = self.verify(last_code())
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['user']['role'], 'student')
        self.assertEqual(self.post('login', login).status_code, 200)

    def test_students_give_a_department(self):
        self.assertEqual(self.register(department='').status_code, 400)
        self.assertEqual(self.register(role='teacher', department=None).status_code, 400)
        self.register()
        self.assertEqual(User.objects.get().department, 'Computer Engineering')

    def test_cannot_register_as_admin(self):
        self.assertEqual(self.register(role='admin').status_code, 400)

    def test_extra_fields_are_ignored(self):
        self.register(role='teacher', teacher_status='approved', is_staff=True, is_superuser=True,
                      is_email_verified=True)
        user = User.objects.get()
        self.assertEqual(user.teacher_status, 'pending')
        self.assertFalse(user.is_staff or user.is_superuser or user.is_email_verified)

    def test_only_university_emails(self):
        for email in ('a@gmail.com', 'a@unilag.edu.ng.evil.com', 'a@evilunilag.edu.ng', 'a@x.unilag.edu.ng'):
            self.assertEqual(self.register(email=email).status_code, 400, email)

    def test_weak_password_refused(self):
        self.assertIn('password', self.register(password='password123').json())

    def test_same_name_can_register_twice(self):
        self.register()
        response = self.register(email='ada2@live.unilag.edu.ng', matric_or_staff_id='230408002')
        self.assertEqual(response.status_code, 201)

    def test_verified_email_and_id_cannot_be_taken(self):
        self.make_user('taken')
        self.assertIn('email', self.register(email='taken@unilag.edu.ng').json())
        self.assertIn('matric_or_staff_id', self.register(matric_or_staff_id='id-TAKEN').json())

    def test_unverified_signup_cannot_block_the_real_owner(self):
        self.register(password='Attacker-Pass-99', role='teacher')
        EmailCode.objects.update(sent_at=timezone.now() - timedelta(minutes=2))
        self.assertEqual(self.register().status_code, 201)
        user = User.objects.get()
        self.assertEqual((user.role, user.teacher_status), ('student', 'none'))
        self.assertEqual(self.verify(last_code()).status_code, 200)

    def test_code_alone_does_not_activate_someone_elses_signup(self):
        self.register(password='Attacker-Pass-99')
        self.assertEqual(self.verify(last_code(), password=PASSWORD).status_code, 400)
        self.assertFalse(User.objects.get().is_email_verified)


class EmailCodeTests(AccountTestCase):
    def test_code_is_not_stored_in_plain_text(self):
        self.register()
        self.assertNotIn(last_code(), EmailCode.objects.get().code_hash)

    def test_locked_after_five_wrong_tries(self):
        self.register()
        code = last_code()
        wrong = '000000' if code != '000000' else '111111'
        for _ in range(settings.EMAIL_CODE_MAX_ATTEMPTS):
            self.assertEqual(self.verify(wrong).status_code, 400)
        self.assertEqual(self.verify(code).status_code, 400)

    def test_code_expires(self):
        self.register()
        EmailCode.objects.update(sent_at=timezone.now() - timedelta(minutes=16))
        self.assertEqual(self.verify(last_code()).status_code, 400)

    def test_resend_waits_a_minute(self):
        self.register()
        self.post('resend-verification', {'email': 'ada@live.unilag.edu.ng'})
        self.assertEqual(len(mail.outbox), 1)

    def test_resend_and_reset_do_not_reveal_accounts(self):
        self.make_user('known')
        for path in ('resend-verification', 'password-reset'):
            known = self.post(path, {'email': 'known@unilag.edu.ng'})
            unknown = self.post(path, {'email': 'nobody@unilag.edu.ng'})
            self.assertEqual((known.status_code, known.json()), (unknown.status_code, unknown.json()))

    def test_mail_server_failure_does_not_crash_registration(self):
        with mock.patch('accounts.services.send_mail', side_effect=ConnectionError), self.assertLogs('accounts'):
            response = self.register()
        self.assertEqual((response.status_code, response.json()['code_sent']), (201, False))


class LoginTests(AccountTestCase):
    def setUp(self):
        super().setUp()
        self.user = self.make_user('ada')
        self.browser = self.client_for()

    def login(self, password=PASSWORD):
        return self.post('login', {'email': 'ada@unilag.edu.ng', 'password': password}, self.browser)

    def test_refresh_token_only_in_protected_cookie(self):
        response = self.login()
        self.assertNotIn('refresh', response.json())
        cookie = response.cookies[settings.REFRESH_COOKIE_NAME]
        self.assertTrue(cookie['httponly'])
        self.assertEqual((cookie['samesite'], cookie['path']), ('Strict', '/api/auth/'))

    def test_refresh_needs_app_header_and_rotates(self):
        self.login()
        old = self.browser.cookies[settings.REFRESH_COOKIE_NAME].value
        self.assertIn(self.post('refresh', client=self.browser).status_code, (401, 403))
        response = self.post('refresh', client=self.browser, **APP)
        self.assertEqual(response.status_code, 200)
        me = self.client_for().get('/api/auth/me/', HTTP_AUTHORIZATION=f'Bearer {response.json()["access"]}')
        self.assertEqual(me.json()['email'], self.user.email)
        self.assertEqual(self.refresh_with(self.cookie()), 200)
        self.assertEqual(self.refresh_with(old), 401)

    def cookie(self):
        return self.browser.cookies[settings.REFRESH_COOKIE_NAME].value

    def refresh_with(self, token):
        self.browser.cookies[settings.REFRESH_COOKIE_NAME] = token
        return self.post('refresh', client=self.browser, **APP).status_code

    def test_lost_reply_can_be_retried_and_cancels_the_lost_token(self):
        self.login()
        old = self.cookie()
        self.assertEqual(self.refresh_with(old), 200)
        lost = self.cookie()
        self.assertEqual(self.refresh_with(old), 200)
        current = self.cookie()
        self.assertEqual(self.refresh_with(lost), 401)
        self.assertEqual(self.refresh_with(current), 200)

    def test_retry_stops_after_the_grace_period(self):
        self.login()
        old = self.cookie()
        with self.settings(REFRESH_GRACE_SECONDS=0):
            self.assertEqual(self.refresh_with(old), 200)
        self.assertEqual(self.refresh_with(old), 401)

    def test_logout_also_ends_the_token_before_it(self):
        self.login()
        old = self.cookie()
        self.refresh_with(old)
        self.post('logout', client=self.browser, **APP)
        self.assertEqual(self.refresh_with(old), 401)

    def test_access_token_cannot_be_used_to_refresh(self):
        self.assertEqual(self.refresh_with(self.login().json()['access']), 401)

    def test_logout_ends_the_session(self):
        self.login()
        token = self.browser.cookies[settings.REFRESH_COOKIE_NAME].value
        self.assertEqual(self.post('logout', client=self.browser, **APP).status_code, 204)
        self.browser.cookies[settings.REFRESH_COOKIE_NAME] = token
        self.assertEqual(self.post('refresh', client=self.browser, **APP).status_code, 401)

    def test_refresh_without_cookie_is_401(self):
        self.assertEqual(self.post('refresh', **APP).status_code, 401)

    def test_deactivated_user_cannot_refresh(self):
        self.login()
        User.objects.update(is_active=False)
        self.assertEqual(self.post('refresh', client=self.browser, **APP).status_code, 401)

    def test_password_guessing_is_throttled(self):
        codes = [self.login('wrong').status_code for _ in range(11)]
        self.assertEqual(codes, [400] * 10 + [429])

    def test_password_reset_ends_other_logins(self):
        access = self.login().json()['access']
        self.post('password-reset', {'email': self.user.email})
        data = {'email': self.user.email, 'code': last_code(), 'password': 'Brand-New-Pass-7'}
        self.assertEqual(self.post('password-reset/confirm', data).status_code, 200)
        self.assertEqual(self.post('password-reset/confirm', data).status_code, 400)  # single use
        self.assertEqual(self.post('refresh', client=self.browser, **APP).status_code, 401)
        old = self.client_for().get('/api/auth/me/', HTTP_AUTHORIZATION=f'Bearer {access}')
        self.assertEqual(old.status_code, 401)
        self.assertEqual(self.login('Brand-New-Pass-7').status_code, 200)


class ProfileTests(AccountTestCase):
    def test_cannot_change_role_or_id(self):
        user = self.make_user('ada')
        client = self.client_for(user)
        client.patch('/api/auth/me/', {'role': 'teacher', 'teacher_status': 'approved', 'first_name': 'Adaeze'})
        self.assertEqual(client.patch('/api/auth/me/', {'matric_or_staff_id': 'OTHER-1'}).status_code, 400)
        user.refresh_from_db()
        self.assertEqual((user.role, user.first_name, user.matric_or_staff_id), ('student', 'Adaeze', 'ID-ADA'))


class TeacherApprovalTests(AccountTestCase):
    def test_pending_teacher_has_no_teacher_powers(self):
        for status in ('pending', 'rejected'):
            teacher = self.make_user(status, 'teacher', status=status)
            client = self.client_for(teacher)
            self.assertEqual(client.post('/api/courses/', {'code': 'X1'}).status_code, 403)
            for path in ('/api/courses/', '/api/attendance/sessions/', '/api/materials/'):
                self.assertEqual(client.get(path).status_code, 403, path)

    def test_admin_action_approves_and_is_audited(self):
        teacher = self.make_user('new', 'teacher', status='pending')
        student = self.make_user('student')
        admin = User.objects.create_superuser('boss', 'boss@unilag.edu.ng', PASSWORD)
        self.client.force_login(admin)
        self.client.post('/admin/accounts/user/', {
            'action': 'approve_teachers', '_selected_action': [teacher.pk, student.pk],
        })
        teacher.refresh_from_db()
        student.refresh_from_db()
        self.assertTrue(teacher.is_approved_teacher)
        self.assertEqual(student.teacher_status, 'none')
        self.assertEqual(AuditEvent.objects.get().action, 'teacher_approved')

    def test_admin_pages_load(self):
        admin = User.objects.create_superuser('boss', 'boss@unilag.edu.ng', PASSWORD)
        self.client.force_login(admin)
        self.assertEqual(self.client.get(f'/admin/accounts/user/{admin.pk}/change/').status_code, 200)
        self.assertEqual(self.client.get('/admin/accounts/user/add/').status_code, 200)
        self.assertTrue(site.is_registered(User))
