import re

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers

from .models import User


def clean_new_password(password, user):
    try:
        validate_password(password, user)
    except DjangoValidationError as error:
        raise serializers.ValidationError({'password': list(error.messages)})


class LowercaseEmailField(serializers.EmailField):
    def to_internal_value(self, data):
        return super().to_internal_value(data).lower()


class IdNumberField(serializers.CharField):
    """A matric or staff number: letters, digits, slashes and dashes."""

    def __init__(self, **kwargs):
        super().__init__(min_length=4, max_length=30, **kwargs)

    def to_internal_value(self, data):
        value = super().to_internal_value(data).upper()
        if not re.fullmatch(r'[A-Z0-9/-]+', value):
            raise serializers.ValidationError('Use only letters, numbers, slashes and dashes.')
        return value


class UserSerializer(serializers.ModelSerializer):
    display_name = serializers.CharField(read_only=True)
    profile_complete = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = [
            'id', 'email', 'role', 'teacher_status', 'matric_or_staff_id', 'department',
            'is_email_verified', 'first_name', 'last_name', 'display_name', 'profile_complete',
        ]


class ProfileSerializer(serializers.ModelSerializer):
    matric_or_staff_id = IdNumberField(required=False)
    first_name = serializers.CharField(max_length=150)

    class Meta:
        model = User
        fields = ['first_name', 'last_name', 'matric_or_staff_id', 'department']

    def validate_matric_or_staff_id(self, value):
        current = self.instance.matric_or_staff_id
        if current and value != current:
            raise serializers.ValidationError('Ask an admin to change your ID number.')
        if User.objects.filter(matric_or_staff_id=value).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError('This ID number is already in use.')
        return value


class RegisterSerializer(serializers.Serializer):
    email = LowercaseEmailField()
    password = serializers.CharField(max_length=128, trim_whitespace=False)
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    matric_or_staff_id = IdNumberField()
    department = serializers.CharField(max_length=100, required=False)
    # "admin" is not a choice here on purpose.
    role = serializers.ChoiceField(choices=[User.Role.STUDENT, User.Role.TEACHER])

    def validate_email(self, value):
        if value.rsplit('@', 1)[-1] not in settings.ALLOWED_EMAIL_DOMAINS:
            allowed = ' or '.join(f'@{domain}' for domain in settings.ALLOWED_EMAIL_DOMAINS)
            raise serializers.ValidationError(f'Use your university email ({allowed}).')
        if User.objects.filter(email=value, is_email_verified=True).exists():
            raise serializers.ValidationError('An account with this email already exists. Sign in instead.')
        return value

    def validate_matric_or_staff_id(self, value):
        if User.objects.filter(matric_or_staff_id=value, is_email_verified=True).exists():
            raise serializers.ValidationError('This ID number is already in use.')
        return value

    def validate(self, attrs):
        if attrs['role'] == User.Role.STUDENT and not attrs.get('department'):
            raise serializers.ValidationError({'department': 'Enter your department.'})
        clean_new_password(
            attrs['password'],
            User(email=attrs['email'], first_name=attrs['first_name'], last_name=attrs['last_name']),
        )
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        """An unverified account proves nothing, so signing up again replaces
        its details. Nobody can block an email or ID number they don't own."""
        password = validated_data.pop('password')
        email = validated_data['email']
        user = User.objects.filter(email=email).first() or User(email=email, username=email)
        User.objects.filter(
            matric_or_staff_id=validated_data['matric_or_staff_id'], is_email_verified=False
        ).exclude(pk=user.pk).update(matric_or_staff_id=None)
        for field, value in validated_data.items():
            setattr(user, field, value)
        user.teacher_status = (
            User.TeacherStatus.PENDING if user.role == User.Role.TEACHER else User.TeacherStatus.NONE
        )
        user.set_password(password)
        user.save()
        return user


class LoginSerializer(serializers.Serializer):
    email = LowercaseEmailField()
    password = serializers.CharField(max_length=128, trim_whitespace=False)


class EmailSerializer(serializers.Serializer):
    email = LowercaseEmailField()


class VerifyEmailSerializer(LoginSerializer):
    code = serializers.RegexField(r'^\d{6}$', error_messages={'invalid': 'Enter the 6-digit code.'})


class PasswordResetConfirmSerializer(EmailSerializer):
    code = serializers.RegexField(r'^\d{6}$', error_messages={'invalid': 'Enter the 6-digit code.'})
    password = serializers.CharField(max_length=128, trim_whitespace=False)
