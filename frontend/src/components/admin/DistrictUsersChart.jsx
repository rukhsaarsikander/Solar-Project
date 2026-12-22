import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import api from '../../servicess/api';
import { fetchPunjabDistrictsGeoJson } from '../../utils/punjabGeoJson';
import { useLanguage } from '../../context/LanguageContext';
import { ADMIN_EXTENDED_COPY, dashboardText } from '../../content/dashboardTranslations';

const normalizeName = (value = '') => value
    .toUpperCase()
    .replace(/\bDISTRICT\b/g, '')
    .replace(/[^A-Z0-9]/g, '');

const displayName = (value = '') => value
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const niceMaximum = (value) => {
    if (value <= 5) return 5;
    const magnitude = 10 ** Math.floor(Math.log10(value));
    return Math.ceil(value / magnitude) * magnitude;
};

export default function DistrictUsersChart() {
    const { language } = useLanguage();
    const text = ADMIN_EXTENDED_COPY[language].district;
    const [districts, setDistricts] = useState([]);
    const [geoJson, setGeoJson] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [sortBy, setSortBy] = useState('count');
    const [showActiveOnly, setShowActiveOnly] = useState(false);

    const loadData = useCallback(async ({ silent = false, forceGeo = false } = {}) => {
        if (!silent) setLoading(true);
        try {
            const [countsResult, geoResult] = await Promise.allSettled([
                api.get('/api/admin/district-users'),
                fetchPunjabDistrictsGeoJson({ force: forceGeo }),
            ]);

            if (countsResult.status === 'fulfilled') {
                setDistricts(countsResult.value.data.districts || []);
            }
            if (geoResult.status === 'fulfilled') {
                setGeoJson(geoResult.value);
            }

            if (countsResult.status === 'rejected') {
                setError(countsResult.reason?.response?.data?.message || text.loadError);
            } else {
                setError('');
            }
        } finally {
            if (!silent) setLoading(false);
        }
    }, [text.loadError]);

    useEffect(() => {
        const initialLoad = window.setTimeout(() => loadData(), 0);
        const interval = window.setInterval(() => loadData({ silent: true }), 30000);
        const refreshOnFocus = () => loadData({ silent: true });
        window.addEventListener('focus', refreshOnFocus);
        return () => {
            window.clearTimeout(initialLoad);
            window.clearInterval(interval);
            window.removeEventListener('focus', refreshOnFocus);
        };
    }, [loadData]);

    const chartData = useMemo(() => {
        const byId = new Map(districts.map((district) => [district.id, district]));
        const lookup = new Map(districts.map((district) => [
            normalizeName(district.map_name || district.name),
            district,
        ]));

        if (geoJson?.features?.length) {
            return geoJson.features.map((feature) => {
                const props = feature.properties || {};
                const geoName = props.districts || props.dist_label || props.name || '';
                const district = byId.get(props.id) || lookup.get(normalizeName(geoName));
                return {
                    id: district?.id || props.id || `geo-${normalizeName(geoName)}`,
                    name: language === 'ur'
                        ? (district?.name_ur || props.name_ur || district?.name || props.name || displayName(geoName))
                        : (district?.name || props.name || displayName(geoName)),
                    count: district?.user_count || 0,
                };
            });
        }

        return districts.map((district) => ({
            id: district.id,
            name: language === 'ur' ? (district.name_ur || district.name) : district.name,
            count: district.user_count || 0,
        }));
    }, [districts, geoJson, language]);

    const visibleData = useMemo(() => {
        const filtered = showActiveOnly ? chartData.filter((d) => d.count > 0) : chartData;
        return [...filtered].sort((a, b) => {
            if (sortBy === 'count') {
                return b.count - a.count || a.name.localeCompare(b.name);
            }
            return a.name.localeCompare(b.name);
        });
    }, [chartData, showActiveOnly, sortBy]);

    const maximum = useMemo(() => niceMaximum(Math.max(0, ...chartData.map((d) => d.count))), [chartData]);
    const ticks = useMemo(() => [maximum, maximum * 0.5, 0], [maximum]);
    const totalUsers = useMemo(() => chartData.reduce((sum, d) => sum + d.count, 0), [chartData]);
    const activeCount = useMemo(() => chartData.filter((d) => d.count > 0).length, [chartData]);

    return (
        <section className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-[#5046E5]">
                        <BarChart3 className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                        <h3 className="truncate text-base font-bold tracking-tight text-slate-800">
                            {text.chartTitle}
                        </h3>
                        <p className="truncate text-xs text-slate-500">
                            {dashboardText(text.usersAcross, { users: totalUsers.toLocaleString(), active: activeCount, total: chartData.length })}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => loadData({ forceGeo: true })}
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

            <div className="flex h-[290px] flex-col p-4 sm:h-[330px]">
                <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                        <button
                            type="button"
                            onClick={() => setSortBy('count')}
                            className={`rounded-md px-2.5 py-1 transition ${sortBy === 'count' ? 'bg-white text-[#5046E5] shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            {text.highest}
                        </button>
                        <button
                            type="button"
                            onClick={() => setSortBy('alpha')}
                            className={`rounded-md px-2.5 py-1 transition ${sortBy === 'alpha' ? 'bg-white text-[#5046E5] shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            {text.alphabetical}
                        </button>
                    </div>

                    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                        <button
                            type="button"
                            onClick={() => setShowActiveOnly(false)}
                            className={`rounded-md px-2.5 py-1 transition ${!showActiveOnly ? 'bg-white text-[#5046E5] shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            {text.all} ({chartData.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowActiveOnly(true)}
                            className={`rounded-md px-2.5 py-1 transition ${showActiveOnly ? 'bg-white text-[#5046E5] shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            {text.active} ({activeCount})
                        </button>
                    </div>
                </div>

                {loading && chartData.every((district) => district.count === 0) ? (
                    <div className="grid flex-1 place-items-center" role="status">
                        <div className="text-center">
                            <span className="mx-auto block size-7 animate-spin rounded-full border-3 border-violet-100 border-t-[#5046E5]" />
                            <p className="mt-2 text-xs font-medium text-slate-500">{text.loadingChart}</p>
                        </div>
                    </div>
                ) : visibleData.length === 0 ? (
                    <div className="grid flex-1 place-items-center rounded-xl border border-dashed border-slate-200 text-center">
                        <p className="text-xs font-medium text-slate-500">{text.noActive}</p>
                    </div>
                ) : (
                    <div className="flex min-h-0 flex-1">
                        <div className="relative mb-12 w-9 shrink-0 border-e border-slate-200">
                            {ticks.map((tick, index) => (
                                <span
                                    key={`${tick}-${index}`}
                                    className="absolute end-2 -translate-y-1/2 text-[10px] tabular-nums text-slate-400"
                                    style={{ top: `${index * 50}%` }}
                                >
                                    {Number.isInteger(tick) ? tick.toLocaleString() : tick.toFixed(1)}
                                </span>
                            ))}
                        </div>

                        <div
                            className="flex-1 overflow-x-auto overflow-y-hidden pb-1"
                            role="region"
                            aria-label={text.chartLabel}
                            tabIndex="0"
                        >
                            <div
                                className="flex h-full flex-col"
                                style={{ minWidth: visibleData.length > 10 ? `${visibleData.length * 30}px` : '100%' }}
                            >
                                <div className="relative flex-1">
                                    {ticks.map((tick, index) => (
                                        <span
                                            key={`${tick}-${index}`}
                                            className="pointer-events-none absolute inset-x-0 border-t border-slate-100"
                                            style={{ top: `${index * 50}%` }}
                                        />
                                    ))}
                                    <div className="absolute inset-0 flex items-end gap-1.5 px-2.5">
                                        {visibleData.map((district) => {
                                            const heightPct = district.count > 0 ? Math.max(4, (district.count / maximum) * 100) : 0;
                                            return (
                                                <div
                                                    key={district.id}
                                                    className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end pt-5"
                                                    tabIndex="0"
                                                    aria-label={`${district.name}: ${district.count} ${district.count === 1 ? text.user : text.usersPlural}`}
                                                >
                                                    <div className="pointer-events-none absolute top-0 z-20 hidden rounded-lg bg-slate-900 px-2.5 py-1.5 text-center text-[11px] text-white shadow-lg group-hover:block group-focus:block">
                                                        <strong className="block whitespace-nowrap">{district.name}</strong>
                                                        <span className="block whitespace-nowrap text-slate-300">
                                                            {district.count.toLocaleString()} {district.count === 1 ? text.user : text.usersPlural}
                                                        </span>
                                                    </div>
                                                    {district.count > 0 && (
                                                        <span className="mb-1 text-[10px] font-bold tabular-nums text-slate-500">
                                                            {district.count.toLocaleString()}
                                                        </span>
                                                    )}
                                                    <div
                                                        className={`w-full max-w-6 rounded-t-md transition-all duration-300 group-hover:bg-[#4338CA] group-focus:bg-[#4338CA] ${district.count > 0 ? 'bg-[#6D5CE7]' : 'bg-slate-200'}`}
                                                        style={{ height: district.count > 0 ? `${heightPct}%` : '2px' }}
                                                        aria-hidden="true"
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="flex h-12 shrink-0 items-start gap-1.5 px-2.5 pt-1.5">
                                    {visibleData.map((district) => (
                                        <div key={`${district.id}-label`} className="relative min-w-0 flex-1">
                                            <span
                                                className="block origin-top-left translate-x-1/2 rotate-45 whitespace-nowrap text-[9px] font-medium text-slate-500"
                                                title={district.name}
                                            >
                                                {district.name}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
