"""Distance, and signs that a location is not real."""

import math
from datetime import timedelta

from django.conf import settings
from django.db.models import Q
from django.utils import timezone

from ..models import AttendanceRecord

EARTH_RADIUS_M = 6371000


def haversine_distance(lat1, lon1, lat2, lon2):
    """Distance in metres between two GPS coordinates."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = math.sin(d_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    return 2 * EARTH_RADIUS_M * math.atan2(math.sqrt(a), math.sqrt(1 - a))


FAKE_LOCATION = 'fake_location'
IMPOSSIBLE_TRAVEL = 'impossible_travel'
LOW_ACCURACY = 'low_gps_accuracy'
SHARED_DEVICE = 'shared_device'

# After these the student cannot simply try again; the lecturer has to decide.
FINAL = {FAKE_LOCATION, IMPOSSIBLE_TRAVEL}


def find_problem(record, latitude, longitude, accuracy, tampered):
    """Why this location cannot be trusted, or None. The record still holds the
    last trusted location, so jumping from home into class is noticed."""
    if tampered or accuracy < 1:  # no real phone is accurate to under a metre
        return FAKE_LOCATION
    if accuracy > settings.MAX_ACCURACY_M:
        return LOW_ACCURACY
    if _travelled_too_fast(record, latitude, longitude, accuracy):
        return IMPOSSIBLE_TRAVEL
    return None


def is_inside(distance, radius, accuracy):
    """Phones say how far off their location may be, and indoors that is often
    more than the size of the room. Give students that much, up to a limit."""
    return distance - min(accuracy, settings.GPS_ALLOWANCE_M) <= radius


def _travelled_too_fast(record, latitude, longitude, accuracy):
    previous = (
        AttendanceRecord.objects.filter(student_id=record.student_id, located_at__isnull=False)
        .order_by('-located_at').first()
    )
    if previous is None:
        return False
    metres = haversine_distance(previous.latitude, previous.longitude, latitude, longitude)
    metres -= accuracy + (previous.accuracy_m or 0)
    if metres < 1000:  # GPS noise, or walking between lecture halls
        return False
    hours = (timezone.now() - previous.located_at).total_seconds() / 3600
    return metres / 1000 > settings.MAX_TRAVEL_KMH * hours


def others_in_session(record):
    return AttendanceRecord.objects.filter(session_id=record.session_id).exclude(student_id=record.student_id)


def device_already_used(record):
    return others_in_session(record).filter(
        device_id=record.device_id, method=AttendanceRecord.Method.QR
    ).exists()


def forget_old_locations():
    """Erase where students were, and their phones' ids, once a class is long
    over. The result, the time and the distance from the class stay."""
    cutoff = timezone.now() - timedelta(days=settings.LOCATION_KEEP_DAYS)
    return AttendanceRecord.objects.filter(
        Q(located_at__isnull=False) | ~Q(device_id=''), created_at__lt=cutoff,
    ).update(latitude=None, longitude=None, accuracy_m=None, located_at=None, device_id='')
