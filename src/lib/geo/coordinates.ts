/**
 * Strict geographic coordinate validation and conversion utilities.
 *
 * Coordinate order convention:
 * - GeoJSON / WKT / Geoapify circle & proximity params: [longitude, latitude]
 * - Leaflet & standard UI objects: [latitude, longitude]
 */

export interface LatLng {
  latitude: number;
  longitude: number;
}

export function isValidLatitude(lat: unknown): lat is number {
  return typeof lat === "number" && Number.isFinite(lat) && lat >= -90 && lat <= 90;
}

export function isValidLongitude(lng: unknown): lng is number {
  return typeof lng === "number" && Number.isFinite(lng) && lng >= -180 && lng <= 180;
}

export function isValidCoordinate(lat: unknown, lng: unknown): boolean {
  if (!isValidLatitude(lat) || !isValidLongitude(lng)) return false;
  return true;
}

export function isValidNonZeroCoordinate(lat: unknown, lng: unknown): boolean {
  if (!isValidLatitude(lat) || !isValidLongitude(lng)) return false;
  return !(lat === 0 && lng === 0);
}

/**
 * Exact unrounded great-circle Haversine distance in kilometres.
 * Returns null when either coordinate pair is invalid or (0, 0).
 */
export function calculateExactDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number | null {
  if (!isValidNonZeroCoordinate(lat1, lng1) || !isValidNonZeroCoordinate(lat2, lng2)) {
    return null;
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function parseValidatedCoordinate(latRaw: unknown, lngRaw: unknown): LatLng | null {
  const lat = typeof latRaw === "string" && latRaw.trim() !== "" ? Number(latRaw) : latRaw;
  const lng = typeof lngRaw === "string" && lngRaw.trim() !== "" ? Number(lngRaw) : lngRaw;
  if (!isValidLatitude(lat) || !isValidLongitude(lng)) return null;
  return { latitude: lat, longitude: lng };
}

/**
 * Converts a GeoJSON [longitude, latitude] tuple into validated { latitude, longitude }.
 */
export function geoJsonToLatLng(coords: unknown): LatLng | null {
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!isValidLatitude(lat) || !isValidLongitude(lng)) return null;
  return { latitude: lat, longitude: lng };
}

/**
 * Returns a Leaflet-ordered [latitude, longitude] tuple after validating bounds.
 */
export function toLeafletLatLng(lat: number, lng: number): [number, number] | null {
  if (!isValidLatitude(lat) || !isValidLongitude(lng)) return null;
  return [lat, lng];
}

/**
 * Great-circle Haversine distance in kilometres (rounded to 1 decimal place).
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  if (!isValidCoordinate(lat1, lng1) || !isValidCoordinate(lat2, lng2)) {
    return 0;
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function buildOpenStreetMapUrl(lat: number, lng: number, zoom = 15): string {
  const safeLat = isValidLatitude(lat) ? lat.toFixed(5) : "0.00000";
  const safeLng = isValidLongitude(lng) ? lng.toFixed(5) : "0.00000";
  return `https://www.openstreetmap.org/?mlat=${safeLat}&mlon=${safeLng}#map=${zoom}/${safeLat}/${safeLng}`;
}
