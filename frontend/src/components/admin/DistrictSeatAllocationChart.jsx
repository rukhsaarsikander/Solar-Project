import { BarChart3, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../servicess/api';

const copy = {
    en: { title: 'Major Punjab districts — solar seats', subtitle: 'Official allocations and current assignment capacity', allocated: 'Allocated', assigned: 'Assigned', remaining: 'Remaining', refresh: 'Refresh', loading: 'Loading allocations…', error: 'Unable to load district seat allocations.', zero: 'Zero allocation' },
    ur: { title: 'پنجاب کے بڑے اضلاع — سولر سیٹیں', subtitle: 'سرکاری مختص سیٹیں اور موجودہ اسائنمنٹ کی گنجائش', allocated: 'مختص', assigned: 'تفویض شدہ', remaining: 'باقی', refresh: 'تازہ کریں', loading: 'مختص سیٹیں لوڈ ہو رہی ہیں…', error: 'ضلع وار سیٹوں کی تفصیل لوڈ نہیں ہو سکی۔', zero: 'صفر مختص' },
};

// Presentation-only selection: names and all seat values still come from the API.
// Full district allocation remains available on the Solar Installations page.
const MAJOR_PUNJAB_DISTRICTS = new Set([
    'lahore', 'faisalabad', 'rawalpindi', 'gujranwala', 'multan', 'sialkot',
    'bahawalpur', 'sargodha', 'sahiwal', 'gujrat', 'sheikhupura', 'kasur',
    'okara', 'rahim yar khan', 'rahimyar khan', 'dera ghazi khan', 'd g khan',
]);

const normalizeDistrict = (name = '') => name.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();

export default function DistrictSeatAllocationChart() {
    const { language } = useLanguage();
    const text = copy[language] || copy.en;
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [inventory, setInventory] = useState(null);

    const load = useCallback(async ({ silent = false } = {}) => {
        if (!silent) setLoading(true);
        try {
            const [response,inventoryResponse] = await Promise.all([api.get('/api/admin/installations/dashboard'),api.get('/api/admin/inventory/dashboard')]);
            setRows(response.data.data || []);
            setInventory(inventoryResponse.data.data || null);
            setError('');
        } catch (requestError) {
            setError(requestError.response?.data?.message || text.error);
        } finally {
            if (!silent) setLoading(false);
        }
    }, [text.error]);

    useEffect(() => {
        const initial = window.setTimeout(load, 0);
        const interval = window.setInterval(() => load({ silent: true }), 30000);
        const refresh = () => load({ silent: true });
        window.addEventListener('focus', refresh);
        window.addEventListener('solar-installations-updated', refresh);
        return () => {
            window.clearTimeout(initial);
            window.clearInterval(interval);
            window.removeEventListener('focus', refresh);
            window.removeEventListener('solar-installations-updated', refresh);
        };
    }, [load]);

    const visibleRows = useMemo(() => rows.filter((row) => MAJOR_PUNJAB_DISTRICTS.has(normalizeDistrict(row.district_name))), [rows]);
    const maximum = useMemo(() => Math.max(1, ...visibleRows.map((row) => row.allocated_seats)), [visibleRows]);
    const totals = useMemo(() => visibleRows.reduce((sum, row) => ({
        allocated: sum.allocated + row.allocated_seats,
        assigned: sum.assigned + row.assigned_systems,
        remaining: sum.remaining + row.remaining_seats,
    }), { allocated: 0, assigned: 0, remaining: 0 }), [visibleRows]);

    return <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-violet-50 text-[#5046E5]"><BarChart3 className="size-4" /></span>
                <div><h3 className="font-bold text-slate-800">{text.title}</h3><p className="text-xs text-slate-500">{text.subtitle}</p></div>
            </div>
            <button type="button" onClick={()=>load()} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold text-slate-600"><RefreshCw className={`size-3.5 ${loading?'animate-spin':''}`}/>{text.refresh}</button>
        </div>
        <div className="grid grid-cols-2 border-b bg-slate-50/60 text-center text-xs sm:grid-cols-5">
            <Total label="Total systems" value={inventory?.total_systems||0} color="text-slate-800"/><Total label={text.allocated} value={inventory?.allocated_to_districts||totals.allocated} color="text-[#5046E5]"/><Total label={text.assigned} value={inventory?.assigned_systems||totals.assigned} color="text-emerald-700"/><Total label="Unassigned" value={inventory?.unassigned_systems||0} color="text-sky-700"/><Total label={text.remaining} value={totals.remaining} color="text-amber-700"/>
        </div>
        {error && <p className="m-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
        {loading && !rows.length ? <p className="p-8 text-center text-sm text-slate-500">{text.loading}</p> : <div className="max-h-[430px] overflow-auto p-4">
            <div className="mb-3 flex flex-wrap gap-4 text-xs text-slate-600"><Legend color="bg-[#6D5CE7]" label={text.allocated}/><Legend color="bg-emerald-500" label={text.assigned}/><Legend color="bg-amber-400" label={text.remaining}/></div>
            <div className="space-y-3">{visibleRows.map((row) => {
                const name=language==='ur' ? (row.district_name_ur || row.district_name) : row.district_name;
                const tooltip=`${name} — ${text.allocated}: ${row.allocated_seats}, ${text.assigned}: ${row.assigned_systems}, ${text.remaining}: ${row.remaining_seats}`;
                return <div key={row.district_id} className="grid grid-cols-[minmax(90px,150px)_1fr] items-center gap-3" title={tooltip}>
                    <span className="truncate text-xs font-semibold text-slate-700" dir={language==='ur'?'rtl':'ltr'}>{name}</span>
                    <div className="space-y-1">
                        <Bar value={row.allocated_seats} maximum={maximum} color="bg-[#6D5CE7]" zero={text.zero}/>
                        <Bar value={row.assigned_systems} maximum={maximum} color="bg-emerald-500"/>
                        <Bar value={row.remaining_seats} maximum={maximum} color="bg-amber-400"/>
                    </div>
                </div>;
            })}</div>
        </div>}
    </section>;
}

function Bar({value,maximum,color,zero}) { const width=value>0?Math.max(2,(value/maximum)*100):0; return <div className="relative h-3 rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{width:`${width}%`}}/><span className="absolute inset-y-0 start-2 text-[9px] font-bold leading-3 text-slate-700">{value}{value===0&&zero?` · ${zero}`:''}</span></div>; }
function Legend({color,label}) { return <span className="inline-flex items-center gap-1.5"><i className={`size-2.5 rounded-sm ${color}`}/>{label}</span>; }
function Total({label,value,color}) { return <div className="p-3"><b className={`block text-lg ${color}`}>{value.toLocaleString()}</b>{label}</div>; }
