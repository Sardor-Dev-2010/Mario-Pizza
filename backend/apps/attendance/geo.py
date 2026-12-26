"""Geofence utilities: distance calculation and geofence containment check."""

from decimal import ROUND_HALF_UP, Decimal
from math import asin, cos, radians, sin, sqrt

from apps.branches.models import Geofence

EARTH_RADIUS_METERS = 6371000.0


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> Decimal:
    """Calculate great-circle distance between two points using the haversine formula."""
    lat1_r = radians(lat1)
    lat2_r = radians(lat2)
    dlat = radians(lat2 - lat1)
    dlon = radians(lon2 - lon1)
    a = sin(dlat / 2) ** 2 + cos(lat1_r) * cos(lat2_r) * sin(dlon / 2) ** 2
    c = 2 * asin(sqrt(a))
    return (Decimal(str(c * EARTH_RADIUS_METERS))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def find_matching_geofence(
    branch, latitude: float, longitude: float, max_accuracy: int
) -> tuple[Geofence | None, Decimal | None, bool]:
    """
    Find an active geofence that contains the given coordinates.

    Returns (geofence, distance_meters, is_inside).
    A point is inside only when the measured distance is within the geofence
    radius itself. The GPS accuracy is used as a strict ceiling (the caller
    rejects low-accuracy fixes separately), NOT added to the radius - adding it
    let a point 250 m away pass a 150 m geofence.
    """
    geofences = Geofence.objects.filter(branch=branch, is_active=True)
    best = None
    best_distance = None
    for gf in geofences:
        dist = haversine_meters(latitude, longitude, float(gf.latitude), float(gf.longitude))
        inside = dist <= gf.radius_meters
        if inside:
            if best is None or dist < best_distance:
                best = gf
                best_distance = dist
    if best is not None:
        return best, best_distance, True
    # Return closest geofence distance for logging even if outside
    if best_distance is None:
        for gf in geofences:
            dist = haversine_meters(latitude, longitude, float(gf.latitude), float(gf.longitude))
            if best_distance is None or dist < best_distance:
                best = gf
                best_distance = dist
    return best, best_distance, False


def verify_gps_against_policy(
    branch, latitude: float, longitude: float, accuracy_meters: int, policy=None
) -> tuple[bool, Decimal | None]:
    """
    Check GPS coordinates against branch attendance policy.

    The caller passes the same effective-dated policy used for lateness, so a
    check-in cannot be judged by a different policy version than the rest of
    the session. Returns (gps_verified, distance_to_nearest_geofence).
    """
    has_geofence = Geofence.objects.filter(branch=branch, is_active=True).exists()
    if policy is None:
        if not has_geofence:
            return True, None
        max_accuracy = 150
    elif not policy.require_gps:
        return True, None
    else:
        max_accuracy = policy.max_gps_accuracy_meters

    if accuracy_meters > max_accuracy:
        return False, None

    _, distance, inside = find_matching_geofence(
        branch, latitude, longitude, max_accuracy
    )
    return inside, distance
