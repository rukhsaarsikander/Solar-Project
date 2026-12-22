import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Printer, RefreshCw, Search } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Pagination from '../../components/Pagination';
import api, { getAuthToken } from '../../servicess/api';
import { useAuth } from '../../context/AuthContext';

const reports = [
    ['users', 'Registered Users'], ['applications', 'Applications'], ['eligibility', 'Eligibility'],
    ['email-verification', 'Email Verification'], ['consumer-verification', 'Consumer & Feeder Verification'],
    ['ballot', 'Ballot'], ['installations', 'Installation'],
];
const emptyFilters = { date_from: '', date_to: '', district_id: '', application_status: '', eligibility_status: '', email_status: '', ballot_result: '', verification_status: '', search: '' };
const emptyOptions = { districts: [], application_statuses: [], eligibility_statuses: [], email_statuses: [], ballot_results: [], verification_statuses: [] };
const labels = { total: 'Total', active: 'Active', inactive: 'Inactive', verified: 'Verified', unverified: 'Unverified', in_process: 'Pending / In Process', approved: 'Approved', rejected: 'Rejected', eligible: 'Eligible', ineligible: 'Ineligible', pending: 'Pending', mismatch: 'Mismatch', selected: 'Selected', waiting: 'Waiting' };

export default function ReportsAnalytics() {
    const { hasPermission } = useAuth();
    const [filters, setFilters] = useState(emptyFilters);
    const [applied, setApplied] = useState(emptyFilters);
    const [options, setOptions] = useState(emptyOptions);
    const [optionsLoading, setOptionsLoading] = useState(true);
    const [optionsError, setOptionsError] = useState('');
    const [summary, setSummary] = useState(null);
    const [type, setType] = useState('users');
    const [rows, setRows] = useState([]);
    const [meta, setMeta] = useState(null);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const params = useMemo(() => Object.fromEntries(Object.entries(applied).filter(([, v]) => v !== '')), [applied]);

    const loadOptions = useCallback(async () => {
        setOptionsLoading(true);
        setOptionsError('');
        try {
            const { data } = await api.get('/api/admin/reports/options');
            setOptions({ ...emptyOptions, ...(data.options || {}) });
        } catch (err) {
            setOptionsError(err.response?.data?.message || 'Failed to load filter options.');
        } finally {
            setOptionsLoading(false);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        loadOptions();
    }, [loadOptions]);

    const loadReportData = useCallback(async () => {
        setLoading(true);
        setError('');
        const [summaryResult, rowsResult] = await Promise.allSettled([
            api.get('/api/admin/reports/summary', { params }),
            api.get(`/api/admin/reports/${type}`, { params: { ...params, page, per_page: 15 } }),
        ]);

        const errors = [];
        if (summaryResult.status === 'fulfilled') {
            const data = summaryResult.value.data;
            setSummary(data);
            if (data?.options) {
                setOptions((prev) => ({
                    ...emptyOptions,
                    ...prev,
                    ...Object.fromEntries(Object.entries(data.options).filter(([, list]) => Array.isArray(list) && list.length > 0)),
                }));
            }
        } else {
            errors.push(summaryResult.reason?.response?.data?.message || 'Failed to load report summary.');
        }

        if (rowsResult.status === 'fulfilled') {
            const data = rowsResult.value.data;
            setRows(data.data || []);
            setMeta(data.meta || null);
        } else {
            setRows([]);
            setMeta(null);
            errors.push(rowsResult.reason?.response?.data?.message || 'Failed to load report records.');
        }

        if (errors.length > 0) setError(errors[0]);
        setLoading(false);
    }, [params, page, type]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        loadReportData();
    }, [loadReportData]);

    const apply = (e) => { e.preventDefault(); setPage(1); setApplied(filters); };
    const reset = () => { setFilters(emptyFilters); setApplied(emptyFilters); setPage(1); };
    const chooseType = (next) => { setType(next); setPage(1); };
    const exportCsv = async () => {
        const query = new URLSearchParams(params).toString();
        const response = await fetch(`${api.defaults.baseURL}/api/admin/reports/${type}/export?${query}`, { headers: { Accept: 'text/csv', Authorization: `Bearer ${getAuthToken()}` }, credentials: 'include' });
        if (!response.ok) return;
        const blob = await response.blob(); const url = URL.createObjectURL(blob); const a = document.createElement('a');
        a.href = url; a.download = `${type}-report.csv`; a.click(); URL.revokeObjectURL(url);
    };

    return <DashboardLayout title="Reports & Analytics" subtitle="Real-time operational reporting from registered users and submitted applications.">
        <div className="space-y-5 print:space-y-3">
            <form onSubmit={apply} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print:hidden">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
                    <Field label="From"><input type="date" value={filters.date_from} onChange={e => setFilters({...filters,date_from:e.target.value})}/></Field>
                    <Field label="To"><input type="date" value={filters.date_to} onChange={e => setFilters({...filters,date_to:e.target.value})}/></Field>
                    <FilterSelect label="District" value={filters.district_id} onChange={v => setFilters({...filters,district_id:v})} options={options.districts} placeholder="All districts" emptyLabel="No districts available" loading={optionsLoading} getOption={x => ({ value: String(x.id), label: x.name })} />
                    <FilterSelect label="Application" value={filters.application_status} onChange={v => setFilters({...filters,application_status:v})} options={options.application_statuses} placeholder="All statuses" emptyLabel="No statuses available" loading={optionsLoading} />
                    <FilterSelect label="Eligibility" value={filters.eligibility_status} onChange={v => setFilters({...filters,eligibility_status:v})} options={options.eligibility_statuses} placeholder="All statuses" emptyLabel="No statuses available" loading={optionsLoading} />
                    <FilterSelect label="Email" value={filters.email_status} onChange={v => setFilters({...filters,email_status:v})} options={options.email_statuses} placeholder="All statuses" emptyLabel="No statuses available" loading={optionsLoading} />
                    <FilterSelect label="Ballot" value={filters.ballot_result} onChange={v => setFilters({...filters,ballot_result:v})} options={options.ballot_results} placeholder="All results" emptyLabel="No results available" loading={optionsLoading} />
                    <FilterSelect label="Verification" value={filters.verification_status} onChange={v => setFilters({...filters,verification_status:v})} options={options.verification_statuses} placeholder="All statuses" emptyLabel="No statuses available" loading={optionsLoading} />
                    <Field label="Search"><div className="relative"><Search className="absolute left-2.5 top-2.5 size-4 text-slate-400"/><input className="pl-8!" placeholder="Reference or name" value={filters.search} onChange={e=>setFilters({...filters,search:e.target.value})}/></div></Field>
                    <div className="flex items-end gap-2"><button className="rounded-xl bg-[#5046E5] px-4 py-2.5 text-sm font-semibold text-white">Apply</button><button type="button" onClick={reset} title="Reset filters" className="rounded-xl border px-3 py-2.5"><RefreshCw className="size-4"/></button></div>
                </div>
                {optionsError && <p className="mt-3 text-xs font-medium text-rose-600">{optionsError}</p>}
            </form>

            {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</div>}

            {loading && !summary ? <div className="rounded-2xl bg-white p-10 text-center text-slate-500">Loading reports…</div> : summary && <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Card title="Registered users" value={summary.summary.users.total} detail={`${summary.summary.users.active} active · ${summary.summary.users.verified} email verified`}/>
                    <Card title="Applications" value={summary.summary.applications.total} detail={`${summary.summary.applications.approved} approved · ${summary.summary.applications.rejected} rejected`}/>
                    <Card title="Eligible applicants" value={summary.summary.eligibility.eligible} detail={`${summary.summary.eligibility.ineligible} ineligible`}/>
                    <Card title="Ballot selected" value={summary.summary.ballot.selected} detail={`${summary.summary.ballot.waiting} waiting · ${summary.summary.ballot.rejected} rejected`}/>
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                    <Chart title="Applications by district" rows={summary.districts.slice(0, 12)} label="district" value="applications"/>
                    <Chart title="Registered applicants by district" rows={summary.districts.slice(0, 12)} label="district" value="users"/>
                    <Breakdown title="Application status" data={summary.summary.applications}/><Breakdown title="Verification status" data={summary.summary.verification}/>
                    <Breakdown title="Eligibility" data={summary.summary.eligibility}/><Breakdown title="Ballot results" data={summary.summary.ballot}/>
                </div>
            </>}

            <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 print:hidden"><div className="flex flex-wrap gap-2">{reports.map(([key,name])=><button key={key} onClick={()=>chooseType(key)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${type===key?'bg-[#5046E5] text-white':'bg-slate-100 text-slate-700'}`}>{name}</button>)}</div><div className="flex gap-2">{hasPermission('reports:export')&&type!=='installations'&&<button onClick={exportCsv} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold"><Download className="size-4"/>Excel / CSV</button>}<button onClick={()=>window.print()} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold"><Printer className="size-4"/>Print / PDF</button></div></div>
                <div className="hidden p-4 print:block"><h2 className="text-xl font-bold">{reports.find(x=>x[0]===type)?.[1]} Report</h2><p className="text-xs">Generated {new Date().toLocaleString()}</p></div>
                {type==='installations'?<div className="p-10 text-center text-slate-500">Installation reporting is unavailable because the current database has no installation records or status field.</div>:<ReportTable rows={rows} loading={loading}/>}
                {type!=='installations'&&<div className="print:hidden"><Pagination meta={meta} onPageChange={setPage}/></div>}
            </section>
        </div>
    </DashboardLayout>;
}

function Field({label,children}) { return <label className="text-xs font-semibold text-slate-600">{label}<div className="mt-1 [&_input]:w-full [&_input]:rounded-xl [&_input]:border [&_input]:border-slate-200 [&_input]:px-3 [&_input]:py-2 [&_select]:w-full [&_select]:rounded-xl [&_select]:border [&_select]:border-slate-200 [&_select]:px-3 [&_select]:py-2">{children}</div></label>; }
function FilterSelect({label,value,onChange,options=[],placeholder,emptyLabel,loading,getOption}) {
    const normalized = options.map(item => getOption ? getOption(item) : { value: String(item), label: String(item) });
    return (
        <Field label={label}>
            <select value={value} onChange={e => onChange(e.target.value)} disabled={loading}>
                <option value="">{loading ? 'Loading options…' : placeholder}</option>
                {!loading && normalized.length === 0 && <option value="" disabled>{emptyLabel}</option>}
                {normalized.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
        </Field>
    );
}
function Card({title,value,detail}) { return <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{title}</p><p className="mt-2 text-3xl font-extrabold text-slate-900">{Number(value||0).toLocaleString()}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></div>; }
function Chart({title,rows,label,value}) { const max=Math.max(1,...rows.map(x=>Number(x[value]))); return <div className="rounded-2xl border bg-white p-5"><h3 className="mb-4 font-bold">{title}</h3>{rows.length===0?<p className="text-xs text-slate-500">No data matches these filters.</p>:<div className="space-y-2">{rows.map(x=><div key={x[label]} className="grid grid-cols-[8rem_1fr_2rem] items-center gap-2 text-xs"><span className="truncate">{x[label]}</span><div className="h-2 rounded bg-slate-100"><div className="h-2 rounded bg-[#5046E5]" style={{width:`${Number(x[value])*100/max}%`}}/></div><b>{x[value]}</b></div>)}</div>}</div>; }
function Breakdown({title,data}) { const items=Object.entries(data).filter(([k,v])=>k!=='total'&&typeof v==='number'); const max=Math.max(1,...items.map(([,v])=>v)); return <div className="rounded-2xl border bg-white p-5"><h3 className="mb-4 font-bold">{title}</h3><div className="space-y-3">{items.map(([k,v])=><div key={k}><div className="mb-1 flex justify-between text-xs"><span>{labels[k]||k.replaceAll('_',' ')}</span><b>{v}</b></div><div className="h-2 rounded bg-slate-100"><div className="h-2 rounded bg-emerald-500" style={{width:`${v*100/max}%`}}/></div></div>)}</div></div>; }
function ReportTable({rows,loading}) { const columns=rows[0]?Object.keys(rows[0]):[]; if (loading && rows.length===0) return <p className="p-10 text-center text-slate-500">Loading report records…</p>; return rows.length===0?<p className="p-10 text-center text-slate-500">No records match these filters.</p>:<div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="bg-slate-50"><tr>{columns.map(c=><th key={c} className="whitespace-nowrap p-3 font-bold uppercase text-slate-500">{c.replaceAll('_',' ')}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i} className="border-t">{columns.map(c=><td key={c} className="max-w-xs truncate p-3" title={String(row[c]??'')}>{row[c]??'—'}</td>)}</tr>)}</tbody></table></div>; }
