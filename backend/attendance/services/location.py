"""Distance, and signs that a location may be faked. Signs only flag a record
for the lecturer to look at; they never reject a student automatically."""

import math

from django.conf import settings

from ..models import AttendanceRecord

EARTH_RADIUS_M = 6371000


def haversine_distance(lat1, lon1, lat2, lon2):
    """Distance in metres between two GPS coordinates."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = math.sin(d_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    return 2 * EARTH_RADIUS_M * math.atan2(math.sqrt(a), math.sqrt(1 - a))


LOW_ACCURACY = 'low_gps_accuracy'
SHARED_DEVICE = 'shared_device'
IMPOSSIBLE_TRAVEL = 'impossible_travel'


def find_flags(record):
    flags = []
    if record.accuracy_m is None or record.accuracy_m > settings.FLAG_ACCURACY_M:
        flags.append(LOW_ACCURACY)
    if (
        record.device_id
        and AttendanceRecord.objects.filter(session_id=record.session_id, device_id=record.device_id)
        .exclude(student_id=record.student_id)
        .exists()
    ):
        flags.append(SHARED_DEVICE)
    if _travelled_too_fast(record):
        flags.append(IMPOSSIBLE_TRAVEL)
    return flags


def _travelled_too_fast(record):
    previous = (
        AttendanceRecord.objects.filter(student_id=record.student_id, located_at__lt=record.located_at)
        .exclude(pk=record.pk)
        .order_by('-located_at')
        .first()
    )
    if previous is None:
        return False
    metres = haversine_distance(previous.latitude, previous.longitude, record.latitude, record.longitude)
    if metres < 1000:  # GPS noise, or walking between lecture halls
        return False
    hours = (record.located_at - previous.located_at).total_seconds() / 3600
    return metres / 1000 > settings.FLAG_TRAVEL_KMH * hours
