from django.conf import settings
from django.contrib.auth import authenticate
from rest_framework import permissions, status
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from core.throttles import AuthIPThrottle, CodeEmailThrottle, LoginEmailThrottle, MailEmailThrottle

from .cookies import HasAppHeader, clear_refresh_cookie, login_response, set_refresh_cookie
from .models import EmailCode, User
from .serializers import (
    EmailSerializer,
    LoginSerializer,
    PasswordResetConfirmSerializer,
    ProfileSerializer,
    RegisterSerializer,
    UserSerializer,
    VerifyEmailSerializer,
    clean_new_password,
)
from .services import end_all_logins, send_code, use_code

BAD_LOGIN = 'Incorrect email or password.'
BAD_CODE = 'That code is wrong or has expired. Request a new one if you need it.'
CODE_SENT = 'If that account needs a code, we have sent one. Check your inbox and spam folder.'


class PublicView(APIView):
    """Account endpoints used before login. Any stale token is ignored."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthIPThrottle]

    def read(self, serializer_class):
        serializer = serializer_class(data=self.request.data)
        serializer.is_valid(raise_exception=True)
        return serializer


def check_password(email, password):
    user = User.objects.filter(email=email).first()
    # Run authenticate even for unknown emails so both take the same time.
    return authenticate(username=user.username if user else email, password=password)


class RegisterView(PublicView):
    throttle_classes = [AuthIPThrottle, MailEmailThrottle]

    def post(self, request):
        user = self.read(RegisterSerializer).save()
        sent = send_code(user, EmailCode.Purpose.VERIFY)
        return Response(
            {
                'email': user.email,
                'code_sent': sent,
                'detail': f'We sent a 6-digit code to {user.email}.' if sent
                else 'Account saved, but no new code was sent. Use an earlier code or request another in a minute.',
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(PublicView):
    throttle_classes = [AuthIPThrottle, LoginEmailThrottle]

    def post(self, request):
        data = self.read(LoginSerializer).validated_data
        user = check_password(data['email'], data['password'])
        if user is None:
            raise ValidationError({'detail': BAD_LOGIN})
        if not user.is_email_verified:
            raise PermissionDenied({'detail': 'Verify your email before signing in.', 'code': 'email_not_verified'})
        return login_response(user, UserSerializer(user).data)


class VerifyEmailView(PublicView):
    """Needs the code *and* the password. If someone signs up with your email,
    entering the code they caused to be sent does not activate their account."""

    throttle_classes = [AuthIPThrottle, CodeEmailThrottle]

    def post(self, request):
        data = self.read(VerifyEmailSerializer).validated_data
        user = check_password(data['email'], data['password'])
        if user is None:
            raise ValidationError({'detail': BAD_LOGIN})
        if not user.is_email_verified:
            if not use_code(user, EmailCode.Purpose.VERIFY, data['code']):
                raise ValidationError({'detail': BAD_CODE})
            user.is_email_verified = True
            user.save(update_fields=['is_email_verified'])
        return login_response(user, UserSerializer(user).data)


class ResendVerificationView(PublicView):
    throttle_classes = [AuthIPThrottle, MailEmailThrottle]

    def post(self, request):
        email = self.read(EmailSerializer).validated_data['email']
        user = User.objects.filter(email=email, is_email_verified=False, is_active=True).first()
        if user:
            send_code(user, EmailCode.Purpose.VERIFY)
        return Response({'detail': CODE_SENT})


class PasswordResetView(PublicView):
    throttle_classes = [AuthIPThrottle, MailEmailThrottle]

    def post(self, request):
        email = self.read(EmailSerializer).validated_data['email']
        user = User.objects.filter(email=email, is_active=True).first()
        if user:
            send_code(user, EmailCode.Purpose.RESET)
        return Response({'detail': CODE_SENT})


class PasswordResetConfirmView(PublicView):
    throttle_classes = [AuthIPThrottle, CodeEmailThrottle]

    def post(self, request):
        data = self.read(PasswordResetConfirmSerializer).validated_data
        user = User.objects.filter(email=data['email'], is_active=True).first()
        clean_new_password(data['password'], user or User(email=data['email']))
        if user is None or not use_code(user, EmailCode.Purpose.RESET, data['code']):
            raise ValidationError({'detail': BAD_CODE})
        user.set_password(data['password'])
        user.is_email_verified = True  # the code proved they own the address
        user.save(update_fields=['password', 'is_email_verified'])
        end_all_logins(user)
        return Response({'detail': 'Password changed. Sign in with your new password.'})


class RefreshView(PublicView):
    permission_classes = [HasAppHeader]

    def post(self, request):
        token = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
        if not token:
            raise AuthenticationFailed('Not signed in.')
        serializer = TokenRefreshSerializer(data={'refresh': token})
        try:
            serializer.is_valid(raise_exception=True)
        except (TokenError, User.DoesNotExist) as error:
            raise AuthenticationFailed('Your session has ended. Sign in again.') from error
        data = serializer.validated_data
        return set_refresh_cookie(Response({'access': data['access']}), data['refresh'])

    def get_authenticate_header(self, request):
        return 'Cookie'  # makes DRF answer 401 instead of 403


class LogoutView(PublicView):
    permission_classes = [HasAppHeader]

    def post(self, request):
        token = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
        if token:
            try:
                RefreshToken(token).blacklist()
            except TokenError:
                pass  # already expired or used
        return clear_refresh_cookie(Response(status=status.HTTP_204_NO_CONTENT))


class MeView(APIView):
    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = ProfileSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        return Response(UserSerializer(serializer.save()).data)
