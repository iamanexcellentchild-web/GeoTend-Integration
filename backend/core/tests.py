from unittest import mock

from django.db import DatabaseError
from django.test import SimpleTestCase, TestCase

from . import views


class HeaderTests(TestCase):
    def test_security_headers_on_every_page(self):
        for path in ('/', '/api/health/', '/admin/login/'):
            response = self.client.get(path)
            self.assertIn("script-src 'self'", response['Content-Security-Policy'], path)
            self.assertIn('camera=(self)', response['Permissions-Policy'], path)
            self.assertEqual(response['X-Content-Type-Options'], 'nosniff', path)

    def test_unknown_api_path_is_json_404(self):
        response = self.client.get('/api/nope/')
        self.assertEqual((response.status_code, response['Content-Type']), (404, 'application/json'))


class CompressionTests(TestCase):
    def test_pages_are_compressed(self):
        response = self.client.get('/admin/login/', headers={'accept-encoding': 'gzip'})
        self.assertEqual(response['Content-Encoding'], 'gzip')


class SignedOutTests(SimpleTestCase):
    def test_old_unprefixed_routes_are_gone(self):
        self.assertEqual(self.client.post('/auth/login/').status_code, 405)


@mock.patch('attendance.services.location.forget_old_locations', return_value=2)
class DailyCleanupTests(SimpleTestCase):
    def setUp(self):
        self.enterContext(mock.patch.object(views, 'next_cleanup', 0))
        self.clock = self.enterContext(mock.patch.object(views.time, 'monotonic', return_value=1000))

    def visit(self, seconds_later):
        self.clock.return_value = 1000 + seconds_later
        self.assertEqual(self.client.get('/api/health/').status_code, 200)

    def test_runs_once_a_day(self, forget):
        self.visit(0)
        self.visit(23 * views.HOUR)
        self.assertEqual(forget.call_count, 1)
        self.visit(24 * views.HOUR)
        self.assertEqual(forget.call_count, 2)

    def test_failure_keeps_the_site_up_and_is_tried_again(self, forget):
        forget.side_effect = DatabaseError
        with self.assertLogs('core.views', 'ERROR'):
            self.visit(0)
        forget.side_effect = None
        self.visit(views.HOUR)
        self.assertEqual(forget.call_count, 2)
