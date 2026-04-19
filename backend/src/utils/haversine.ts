const EARTH_RADIUS_MILES = 3959;
const MILES_PER_DEGREE_LAT = 69;

export interface BoundingBox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

/**
 * Returns a lat/lng bounding box around a point.
 * Use as a cheap pre-filter before running haversineMiles.
 * Box is always slightly larger than the circle — never excludes valid points.
 */
export function boundingBoxDeg(
  lat: number,
  lng: number,
  radiusMiles: number,
): BoundingBox {
  const latDelta = radiusMiles / MILES_PER_DEGREE_LAT;
  const lngDelta =
    radiusMiles /
    (Math.abs(Math.cos((lat * Math.PI) / 180)) * MILES_PER_DEGREE_LAT);

  return {
    minLat: lat - latDelta,
    maxLat: lat + latDelta,
    minLng: lng - lngDelta,
    maxLng: lng + lngDelta,
  };
}

/**
 * Haversine great-circle distance between two lat/lng points.
 * Returns distance in miles.
 */
export function haversineMiles(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  return EARTH_RADIUS_MILES * 2 * Math.asin(Math.sqrt(a));
}
