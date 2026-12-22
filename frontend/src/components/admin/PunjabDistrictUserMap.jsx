import { useCallback, useEffect, useMemo, useState } from 'react';
import { GeoJSON, MapContainer, TileLayer } from 'react-leaflet';
import { MapPinned, RefreshCw, Users, X } from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import api from '../../servicess/api';
import { fetchPunjabDistrictsGeoJson } from '../../utils/punjabGeoJson';
import { useLanguage } from '../../context/LanguageContext';
import { ADMIN_EXTENDED_COPY } from '../../content/dashboardTranslations';

const normalizeName = (value = '') => value
    .toUpperCase()
    .replace(/\bDISTRICT\b/g, '')
    .replace(/[^A-Z0-9]/g, '');

const countColor = (count, max) => {
    if (!count) return '#E2E8F0';
    const ratio = max > 0 ? count / max : 0;
    if (ratio <= 0.2) return '#C4B5FD';
    if (ratio <= 0.4) return '#A78BFA';
    if (ratio <= 0.6) return '#8B5CF6';
    if (ratio <= 0.8) return '#6D4ADE';
    return '#4C1D95';
};

export default function PunjabDistrictUserMap() {
    const { language } = useLanguage();
    const text = ADMIN_EXTENDED_COPY[language].district;
    const [districts, setDistricts] = useState([]);
    const [geoJson, setGeoJson] = useState(null);
    const [selected, setSelected] = useState(null);
    const [selectedUsers, setSelectedUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [geoLoading, setGeoLoading] = useState(true);
    const [usersLoading, setUsersLoading] = useState(false);
    const [error, setError] = useState('');
    const [generatedAt, setGeneratedAt] = useState('');

    const loadCounts = useCallback(async ({ silent = false, forceGeo = false } = {}) => {
        if (!silent) {
            setLoading(true);
            if (forceGeo || !geoJson) setGeoLoading(true);
        }
        try {
            const [countsResult, geoResult] = await Promise.allSettled([
                api.get('/api/admin/district-users'),
                fetchPunjabDistrictsGeoJson({ force: forceGeo }),
            ]);

            if (countsResult.status === 'fulfilled') {
                setDistricts(countsResult.value.data.districts || []);
                setGeneratedAt(countsResult.value.data.generated_at || new Date().toISOString());
            }

            if (geoResult.status === 'fulfilled') {
                setGeoJson(geoResult.value);
            }

            if (countsResult.status === 'rejected') {
                setError(countsResult.reason?.response?.data?.message || text.loadError);
            } else if (geoResult.status === 'rejected') {
                setError(geoResult.reason?.response?.data?.message || text.loadError);
            } else {
                setError('');
            }
        } finally {
            if (!silent) {
                setLoading(false);
                setGeoLoading(false);
            }
        }
    }, [geoJson, text.loadError]);

    useEffect(() => {
        const initialLoad = window.setTimeout(() => loadCounts(), 0);
        const interval = window.setInterval(() => loadCounts({ silent: true }), 30000);
        const refreshOnFocus = () => loadCounts({ silent: true });
        window.addEventListener('focus', refreshOnFocus);
        return () => {
            window.clearTimeout(initialLoad);
            window.clearInterval(interval);
            window.removeEventListener('focus', refreshOnFocus);
        };
    }, [loadCounts]);

    const districtById = useMemo(() => new Map(
        districts.map((district) => [district.id, district])
    ), [districts]);
    const districtLookup = useMemo(() => new Map(
        districts.map((district) => [normalizeName(district.map_name || district.name), district])
    ), [districts]);
    const maxCount = useMemo(() => Math.max(0, ...districts.map((district) => district.user_count)), [districts]);
    const totalMappedUsers = useMemo(() => districts.reduce((sum, district) => sum + district.user_count, 0), [districts]);
    const districtsWithUsers = useMemo(() => districts.filter((district) => district.user_count > 0).length, [districts]);

    const resolveFeatureDistrict = useCallback((feature) => {
        const props = feature?.properties || {};
        const mapName = props.districts || props.dist_label || props.name || '';
        return districtById.get(props.id) || districtLookup.get(normalizeName(mapName)) || null;
    }, [districtById, districtLookup]);

    const selectDistrict = useCallback(async (feature) => {
        const props = feature?.properties || {};
        const mapName = props.districts || props.dist_label || props.name || '';
        const district = resolveFeatureDistrict(feature) || {
            id: props.id || null,
            name: props.name || mapName,
            name_ur: props.name_ur || null,
            map_name: mapName,
            user_count: 0,
        };
        setSelected(district);
        setSelectedUsers([]);
        if (!district.id) return;

        setUsersLoading(true);
        try {
            const response = await api.get('/api/admin/district-users', {
                params: { district_id: district.id },
            });
            setSelectedUsers(response.data.users || []);
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Unable to load users for this district.');
        } finally {
            setUsersLoading(false);
        }
    }, [resolveFeatureDistrict]);

    const featureStyle = useCallback((feature) => {
        const props = feature?.properties || {};
        const mapName = props.districts || props.dist_label || props.name || '';
        const district = resolveFeatureDistrict(feature);
        const count = district?.user_count || 0;
        const isSelected = selected && (
            (selected.id && props.id && selected.id === props.id)
            || normalizeName(selected.map_name || selected.name) === normalizeName(mapName)
        );
        return {
            fillColor: countColor(count, maxCount),
            fillOpacity: count > 0 ? 0.8 : 0.45,
            color: isSelected ? '#F59E0B' : '#FFFFFF',
            weight: isSelected ? 2.5 : 1,
        };
    }, [resolveFeatureDistrict, maxCount, selected]);

    const onEachFeature = useCallback((feature, layer) => {
        const props = feature?.properties || {};
        const mapName = props.districts || props.dist_label || props.name || '';
        const district = resolveFeatureDistrict(feature);
        const count = district?.user_count || 0;
        const label = language === 'ur'
            ? (district?.name_ur || props.name_ur || district?.name || props.name || mapName)
            : (district?.name || props.name || mapName);
        layer.on({
            mouseover: (event) => {
                event.target.setStyle({ weight: 2.5, color: '#F59E0B', fillOpacity: 0.9 });
                event.target.bringToFront();
            },
            mouseout: (event) => event.target.setStyle(featureStyle(feature)),
            click: () => selectDistrict(feature),
        });
        layer.bindTooltip(
            `<strong>${label}</strong><br>${count.toLocaleString()} ${count === 1 ? text.user : text.usersPlural}`,
            { sticky: true, direction: 'top', className: 'district-map-tooltip' }
        );
    }, [resolveFeatureDistrict, featureStyle, selectDistrict, language, text.user, text.usersPlural]);

    return (
        <section className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-[#5046E5]">
                        <MapPinned className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                        <h3 className="truncate text-base font-bold tracking-tight text-slate-800">
                            {text.mapTitle}
                        </h3>
                        <p className="truncate text-xs text-slate-500">
                            {text.mapSubtitle}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => loadCounts({ forceGeo: true })}
                    disabled={loading}
                    className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:border-violet-200 hover:text-[#5046E5] disabled:opacity-50"
                >
                    <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                    {text.refresh}
                </button>
            </div>

            {error && (
                <p role="alert" className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                    {error}
                </p>
            )}

            <div className="grid flex-1 md:grid-cols-[minmax(0,1.45fr)_minmax(230px,0.9fr)]">
                <div className="relative h-[290px] bg-slate-100 sm:h-[330px]">
                    {(loading && districts.length === 0) || (geoLoading && !geoJson) ? (
                        <div className="absolute inset-0 z-10 grid place-items-center bg-white/80" role="status">
                            <div className="text-center">
                                <span className="mx-auto block size-7 animate-spin rounded-full border-3 border-violet-100 border-t-[#5046E5]" />
                                <p className="mt-2 text-xs font-medium text-slate-500">{text.loadingMap}</p>
                            </div>
                        </div>
                    ) : null}
                    <MapContainer
                        center={[30.85, 72.3]}
                        zoom={5.85}
                        minZoom={5}
                        maxZoom={10}
                        scrollWheelZoom={false}
                        className="h-full w-full"
                        zoomControl
                    >
                        <TileLayer
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        {geoJson?.features?.length > 0 && (
                            <GeoJSON
                                key={`${generatedAt}-${geoJson.features.length}-${selected?.id || selected?.name || 'none'}`}
                                data={geoJson}
                                style={featureStyle}
                                onEachFeature={onEachFeature}
                            />
                        )}
                    </MapContainer>
                    <div className="pointer-events-none absolute bottom-2.5 start-2.5 z-[500] rounded-lg border border-white/60 bg-white/95 px-2.5 py-2 shadow-md backdrop-blur-sm">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">{text.users}</p>
                        <div className="mt-1 flex items-center gap-1" aria-label={text.mapScale}>
                            {[0, 0.2, 0.4, 0.6, 0.8, 1].map((ratio) => (
                                <span
                                    key={ratio}
                                    className="size-3 rounded-sm"
                                    style={{ backgroundColor: countColor(ratio ? Math.max(1, maxCount * ratio) : 0, maxCount) }}
                                />
                            ))}
                        </div>
                        <div className="mt-0.5 flex justify-between text-[9px] text-slate-500">
                            <span>0</span>
                            <span>{text.high}</span>
                        </div>
                    </div>
                </div>

                <aside className="flex flex-col border-t border-slate-100 bg-white p-4 md:h-[330px] md:border-s md:border-t-0">
                    <div className="grid grid-cols-2 gap-2.5">
                        <div className="rounded-xl bg-violet-50 px-3 py-2.5">
                            <p className="text-[11px] font-semibold text-indigo-800">{text.mappedUsers}</p>
                            <p className="mt-0.5 text-lg font-bold tabular-nums text-indigo-900">{totalMappedUsers.toLocaleString()}</p>
                        </div>
                        <div className="rounded-xl bg-emerald-50 px-3 py-2.5">
                            <p className="text-[11px] font-semibold text-emerald-800">{text.activeDistricts}</p>
                            <p className="mt-0.5 text-lg font-bold tabular-nums text-emerald-900">{districtsWithUsers}</p>
                        </div>
                    </div>

                    {!selected ? (
                        <div className="mt-3 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center">
                            <MapPinned className="size-6 text-slate-300" aria-hidden="true" />
                            <p className="mt-2 text-xs font-semibold text-slate-700">{text.selectDistrict}</p>
                            <p className="mt-1 text-[11px] leading-4 text-slate-500">
                                {text.selectHint}
                            </p>
                        </div>
                    ) : (
                        <div className="mt-3 flex min-h-0 flex-1 flex-col" aria-live="polite">
                            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                                <div className="min-w-0">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#5046E5]">{text.selected}</p>
                                    <h4 className="truncate text-sm font-bold text-slate-800">{language === 'ur' ? (selected.name_ur || selected.name) : selected.name}</h4>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700">
                                        <Users className="size-3" aria-hidden="true" /> {selected.user_count}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => { setSelected(null); setSelectedUsers([]); }}
                                        className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                                        aria-label={text.clearSelection}
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                </div>
                            </div>

                            <div className="mt-2.5 flex-1 space-y-1.5 overflow-y-auto pe-1">
                                {usersLoading && <p className="py-6 text-center text-xs text-slate-500">{text.loadingUsers}</p>}
                                {!usersLoading && selectedUsers.length === 0 && (
                                    <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
                                        {text.noUsers}
                                    </p>
                                )}
                                {!usersLoading && selectedUsers.map((user) => (
                                    <div key={user.id} className="rounded-lg border border-slate-100 px-2.5 py-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="truncate text-xs font-bold text-slate-800">{user.name}</p>
                                                <p className="truncate text-[11px] text-slate-500">{user.email}</p>
                                                {user.phone && <p className="text-[11px] text-slate-400">{user.phone}</p>}
                                            </div>
                                            <span
                                                className={`mt-1 size-2 shrink-0 rounded-full ${user.is_active ? 'bg-emerald-500' : 'bg-slate-300'}`}
                                                title={user.is_active ? 'Active' : 'Disabled'}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </aside>
            </div>
        </section>
    );
}
