from rest_framework.throttling import SimpleRateThrottle


class AuthIPThrottle(SimpleRateThrottle):
    """Broad limit per address for the public account endpoints."""

    scope = 'auth_ip'

    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': self.get_ident(request)}


class EmailThrottle(SimpleRateThrottle):
    """Limit per submitted email, whatever address the request comes from."""

    def get_cache_key(self, request, view):
        data = request.data if hasattr(request.data, 'get') else {}
        email = str(data.get('email') or '').strip().lower()[:254]
        if not email:
            return None
        # Cache keys cannot hold every character an attacker might send.
        return self.cache_format % {'scope': self.scope, 'ident': email.encode().hex()[:200]}


class LoginEmailThrottle(EmailThrottle):
    scope = 'login_email'


class CodeEmailThrottle(EmailThrottle):
    scope = 'code_email'


class MailEmailThrottle(EmailThrottle):
    scope = 'mail_email'
