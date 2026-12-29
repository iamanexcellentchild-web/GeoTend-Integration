"""The refresh token lives in a cookie that page scripts cannot read."""

from django.conf import settings
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken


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
