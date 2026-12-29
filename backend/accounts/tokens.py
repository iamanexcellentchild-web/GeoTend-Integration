"""Login tokens. The refresh token lives in a cookie page scripts cannot read."""

from django.conf import settings
from django.core.cache import cache
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken, UntypedToken


class HasAppHeader(BasePermission):
    """CSRF guard for the cookie endpoints. Another site cannot add a custom
    header without a CORS preflight, and this API never allows one."""

    message = 'Missing X-GeoTend-App header.'

    def has_permission(self, request, view):
        return request.headers.get('X-GeoTend-App') == '1'


def set_refresh_cookie(response, token):
    response.set_cookie(
        settings.REFRESH_COOKIE_NAME,
        str(token),
        max_age=int(settings.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME'].total_seconds()),
        path=settings.REFRESH_COOKIE_PATH,
        httponly=True,
        secure=settings.REFRESH_COOKIE_SECURE,
        samesite='Strict',
    )
    response['Cache-Control'] = 'no-store'
    return response


def clear_refresh_cookie(response):
    response.delete_cookie(settings.REFRESH_COOKIE_NAME, path=settings.REFRESH_COOKIE_PATH, samesite='Strict')
    return response


def login_response(user, user_data):
    refresh = RefreshToken.for_user(user)
    return set_refresh_cookie(Response({'access': str(refresh.access_token), 'user': user_data}), refresh)


def _remember(old_jti, new_token):
    cache.set(f'refresh-replaced:{old_jti}', new_token['jti'], settings.REFRESH_GRACE_SECONDS)


def rotate(token):
    """Return (access, refresh) for a refresh token, which then stops working.

    If the connection drops before the reply arrives, the browser still holds
    the old token. It may be used again for a short time, but only while its
    replacement is untouched: once that is used, logged out or revoked, the
    old token is dead too. The unused replacement is cancelled, so there is
    never more than one working token per login.
    """
    signed = UntypedToken(token)  # checks the signature and expiry only
    if signed.get('token_type') != RefreshToken.token_type:
        raise TokenError('Not a refresh token.')
    jti = signed['jti']

    replacement = OutstandingToken.objects.select_related('user').filter(
        jti=cache.get(f'refresh-replaced:{jti}'), user__is_active=True
    ).first()
    if replacement:
        _, unused = BlacklistedToken.objects.get_or_create(token=replacement)
        if not unused:
            raise TokenError('Token was already replaced.')
        refresh = RefreshToken.for_user(replacement.user)
        _remember(jti, refresh)
        return str(refresh.access_token), refresh

    serializer = TokenRefreshSerializer(data={'refresh': token})
    serializer.is_valid(raise_exception=True)
    refresh = RefreshToken(serializer.validated_data['refresh'])
    _remember(jti, refresh)
    return serializer.validated_data['access'], refresh
