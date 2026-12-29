from django.test import SimpleTestCase, TestCase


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
