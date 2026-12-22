import api from '../servicess/api';

const VALID_GEOMETRY_TYPES = new Set([
    'Point',
    'MultiPoint',
    'LineString',
    'MultiLineString',
    'Polygon',
    'MultiPolygon',
]);

let cachedGeoJson = null;
let inFlightPromise = null;

export function isValidGeoJsonGeometry(geometry) {
    if (!geometry || typeof geometry !== 'object') {
        return false;
    }

    if (geometry.type === 'GeometryCollection') {
        return Array.isArray(geometry.geometries) && geometry.geometries.length > 0;
    }

    return VALID_GEOMETRY_TYPES.has(geometry.type)
        && Array.isArray(geometry.coordinates)
        && geometry.coordinates.length > 0;
}

export function sanitizeFeatureCollection(payload) {
    if (!payload || payload.type !== 'FeatureCollection' || !Array.isArray(payload.features)) {
        throw new Error('Invalid district boundary GeoJSON response.');
    }

    const features = payload.features.filter(
        (feature) => feature
            && feature.type === 'Feature'
            && isValidGeoJsonGeometry(feature.geometry)
    );

    return {
        type: 'FeatureCollection',
        features,
    };
}

export async function fetchPunjabDistrictsGeoJson({ force = false } = {}) {
    if (!force && cachedGeoJson) {
        return cachedGeoJson;
    }

    if (!force && inFlightPromise) {
        return inFlightPromise;
    }

    inFlightPromise = api
        .get('/api/locations/punjab-districts-geojson')
        .then((response) => {
            const sanitized = sanitizeFeatureCollection(response.data);
            cachedGeoJson = sanitized;
            return sanitized;
        })
        .finally(() => {
            inFlightPromise = null;
        });

    return inFlightPromise;
}
