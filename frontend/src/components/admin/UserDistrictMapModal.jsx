import { useCallback, useEffect, useMemo, useState } from 'react';
import { GeoJSON, MapContainer, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { MapPin, RefreshCw, X } from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import { fetchPunjabDistrictsGeoJson } from '../../utils/punjabGeoJson';

const normalizeDistrict = (value = '') => {
    const normalized = value
        .toUpperCase()
        .replace(/\bDISTRICT\b/g, '')
        .replace(/[^A-Z0-9]/g, '');

    const aliases = {
        DGKHAN: 'DERAGHAZIKHAN',
        DGHKHAN: 'DERAGHAZIKHAN',
        MANDIBAHUDDIN: 'MANDIBAHAUDDIN',
        LEIAH: 'LAYYAH',
        RAHIMYARKHAN: 'RAHIMYARKHAN',
        TTSINGH: 'TOBATEKSINGH',
    };

    return aliases[normalized] || normalized;
};

const featureName = (feature) => feature?.properties?.districts || feature?.properties?.dist_label || feature?.properties?.name || '';

function FitPunjabBoundaries({ geoJson }) {
    const map = useMap();

    useEffect(() => {
        if (!geoJson?.features?.length) return undefined;

        const timer = window.setTimeout(() => {
            map.invalidateSize();
            try {
                const layer = L.geoJSON(geoJson);
                const bounds = layer.getBounds();
                if (bounds.isValid()) {
                    map.fitBounds(bounds, { padding: [28, 28], maxZoom: 7 });
                }
            } catch {
                // Keep default Punjab map center if bounds cannot be computed.
            }
        }, 80);
        return () => window.clearTimeout(timer);
    }, [geoJson, map]);

    return null;
}

export default function UserDistrictMapModal({ user, onClose }) {
    const [geoJson, setGeoJson] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const loadBoundaries = useCallback(async (force = false) => {
        setLoading(true);
        setError('');
        try {
            const data = await fetchPunjabDistrictsGeoJson({ force });
            setGeoJson(data);
        } catch (requestError) {
            setError(requestError.response?.data?.message || requestError.message || 'Unable to load district boundaries.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!user) return undefined;
        const timer = window.setTimeout(() => loadBoundaries(), 0);
        return () => window.clearTimeout(timer);
    }, [user, loadBoundaries]);

    const districtId = user?.district_id || null;
    const districtName = user?.location_names?.district || '';
    const selectedFeature = useMemo(() => {
        if (!geoJson?.features?.length) return null;
        return geoJson.features.find((feature) => (
            (districtId && feature.properties?.id === districtId)
            || normalizeDistrict(featureName(feature)) === normalizeDistrict(districtName)
        )) || null;
    }, [districtId, districtName, geoJson]);

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    if (!user) return null;

    const hasPunjabDistrict = Boolean(districtName && selectedFeature);

    return (
        <div
            className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-district-map-title"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div className="w-full max-w-5xl overflow-hidden rounded-[24px] border border-white/20 bg-white shadow-2xl">
                <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-7 sm:py-5">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[#5046E5]">
                            <MapPin className="size-5 shrink-0" aria-hidden="true" />
                            <span className="text-xs font-bold uppercase tracking-[0.14em]">User district map</span>
                        </div>
                        <h2 id="user-district-map-title" className="mt-1 truncate text-xl font-bold text-slate-800 sm:text-2xl">
                            {user.name}
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                            {districtName ? `${districtName}, ${user.location_names?.province || 'Punjab'}` : 'No district is assigned to this user.'}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Close district map" className="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800">
                        <X className="size-5" aria-hidden="true" />
                    </button>
                </header>

                {loading ? (
                    <div className="grid min-h-[360px] place-items-center bg-slate-50 px-6 text-center" role="status">
                        <div>
                            <span className="mx-auto block size-8 animate-spin rounded-full border-3 border-violet-100 border-t-[#5046E5]" />
                            <p className="mt-3 text-sm font-medium text-slate-500">Loading district boundaries...</p>
                        </div>
                    </div>
                ) : error ? (
                    <div className="grid min-h-[360px] place-items-center bg-slate-50 px-6 text-center">
                        <div className="max-w-md">
                            <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-red-100 text-red-600">
                                <MapPin className="size-8" aria-hidden="true" />
                            </span>
                            <h3 className="mt-5 text-lg font-bold text-slate-800">Unable to load district map</h3>
                            <p className="mt-2 text-sm leading-6 text-slate-500">{error}</p>
                            <button
                                type="button"
                                onClick={() => loadBoundaries(true)}
                                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#5046E5] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4338CA]"
                            >
                                <RefreshCw className="size-4" aria-hidden="true" />
                                Retry
                            </button>
                        </div>
                    </div>
                ) : hasPunjabDistrict ? (
                    <div className="relative bg-slate-100">
                        <MapContainer center={[30.7, 72.4]} zoom={6} minZoom={5} maxZoom={11} scrollWheelZoom className="h-[58vh] min-h-[420px] w-full max-h-[650px]">
                            <TileLayer
                                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />
                            <GeoJSON
                                key={`${user.id}-${districtName}-${geoJson.features.length}`}
                                data={geoJson}
                                style={(feature) => {
                                    const selected = (user?.district_id && feature.properties?.id === user.district_id)
                                        || normalizeDistrict(featureName(feature)) === normalizeDistrict(districtName);
                                    return {
                                        fillColor: selected ? '#5046E5' : '#CBD5E1',
                                        fillOpacity: selected ? 0.78 : 0.3,
                                        color: selected ? '#312E81' : '#FFFFFF',
                                        weight: selected ? 3 : 1.2,
                                    };
                                }}
                                onEachFeature={(feature, layer) => {
                                    const selected = (user?.district_id && feature.properties?.id === user.district_id)
                                        || normalizeDistrict(featureName(feature)) === normalizeDistrict(districtName);
                                    layer.bindTooltip(selected ? `${districtName} — ${user.name}` : featureName(feature), {
                                        sticky: true,
                                        direction: 'top',
                                        className: 'district-map-tooltip',
                                    });
                                    if (selected) layer.bringToFront();
                                }}
                            />
                            <FitPunjabBoundaries geoJson={geoJson} />
                        </MapContainer>

                        <div className="pointer-events-none absolute start-4 top-4 z-[500] max-w-[calc(100%-2rem)] rounded-2xl border border-white/70 bg-white/95 px-4 py-3 shadow-lg backdrop-blur-sm sm:start-6 sm:top-6">
                            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">Selected district</p>
                            <div className="mt-1 flex items-center gap-2">
                                <span className="size-3 rounded-sm bg-[#5046E5]" aria-hidden="true" />
                                <strong className="truncate text-base text-slate-800">{districtName}</strong>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="grid min-h-[360px] place-items-center bg-slate-50 px-6 text-center">
                        <div className="max-w-md">
                            <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-slate-200 text-slate-500">
                                <MapPin className="size-8" aria-hidden="true" />
                            </span>
                            <h3 className="mt-5 text-lg font-bold text-slate-800">District boundary unavailable</h3>
                            <p className="mt-2 text-sm leading-6 text-slate-500">
                                {districtName
                                    ? `${districtName} does not match an available Punjab district boundary.`
                                    : 'Assign a Punjab district to this user to display their district map.'}
                            </p>
                        </div>
                    </div>
                )}

                <footer className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500 sm:px-7">
                    <span>Boundary source: WFP/OCHA Pakistan administrative boundaries</span>
                    <button type="button" onClick={onClose} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700">Close</button>
                </footer>
            </div>
        </div>
    );
}
