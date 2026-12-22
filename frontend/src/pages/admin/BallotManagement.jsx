import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import api from '../../servicess/api';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';

export default function BallotManagement(){
 const { toast } = useToast();
 const { hasPermission } = useAuth();
 const [file, setFile] = useState(null);
 const [preview, setPreview] = useState(null);
 const [uploading, setUploading] = useState(false);
 const [importing, setImporting] = useState(false);
 const [history, setHistory] = useState([]);
 const load = useCallback(async () => {
    try {
        const { data } = await api.get('/api/admin/ballots/history');
        setHistory(data.data.data || []);
    } catch (error) {
        toast.error(error.response?.data?.message || 'Unable to load import history.');
    }
 }, [toast]);

 useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
 }, [load]);
 const upload=async e=>{e.preventDefault();if(!file)return;setUploading(true);setPreview(null);try{const data=new FormData();data.append('file',file);const r=await api.post('/api/admin/ballots/preview',data);setPreview(r.data.data);toast.info('File validated. Review the preview before importing.');}catch(err){toast.error(err.response?.data?.errors?.file?.[0]||err.response?.data?.message||'Unable to preview file.');}finally{setUploading(false);}};
 const confirm=async()=>{setImporting(true);try{const r=await api.post(`/api/admin/ballots/imports/${preview.import_id}/confirm`);toast.success(r.data.message);setPreview(null);setFile(null);load();}catch(err){toast.error(err.response?.data?.message||'Import failed.');}finally{setImporting(false);}};
 return <DashboardLayout title="Ballot Management" subtitle="Upload official results provided by the team that conducted the ballot.">
    <div className="space-y-5">{(hasPermission('ballot:preview')||hasPermission('ballot:import')||hasPermission('ballot:manage'))&&<form onSubmit={upload} className="rounded-2xl border bg-white p-5">
    <h2 className="font-bold text-slate-800">Upload CSV or Excel results</h2>
    <p className="mt-1 text-xs text-slate-500">Required columns: Application Reference, Ballot Result. Maximum file size: 5 MB.</p>
    <div className="mt-4 flex flex-wrap gap-3"><input type="file" aria-label="Official ballot results file" disabled={uploading||importing} accept=".csv,.xlsx" required onChange={e=>{setFile(e.target.files?.[0]||null);setPreview(null);}} className="min-w-0 flex-1 rounded-xl border p-2"/>
    <button disabled={uploading||importing} className="rounded-xl bg-[#5046E5] px-5 py-2 font-semibold text-white">{uploading?'Validating…':'Preview'}</button>
    </div>
    </form>}{preview&&<section className="rounded-2xl border bg-white p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
    <div>
    <h2 className="font-bold">Preview: {preview.filename}</h2>
    <p className="text-sm text-slate-500">Total {preview.total_rows} · Valid {preview.valid_rows} · Invalid {preview.invalid_rows}</p>
    </div>
    {(hasPermission('ballot:confirm')||hasPermission('ballot:manage'))&&<button disabled={preview.invalid_rows>0||!preview.valid_rows||importing} onClick={confirm} className="rounded-xl bg-emerald-600 px-5 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{importing?'Importing…':'Confirm Import'}</button>}
    </div>{preview.invalid_rows>0&&<p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-800">Import is blocked. Correct every invalid row and upload the file again.</p>}<div className="mt-4 max-h-80 overflow-auto">
    <table className="w-full text-sm">
    <thead>
    <tr className="border-b text-left">
    <th className="p-2">Application Reference</th>
    <th className="p-2">Result</th>
    </tr>
    </thead>
    <tbody>{preview.rows.map(row=>
    <tr key={row.row_number} className="border-b">
    <td className="p-2 font-mono">{row.application_reference||'—'}</td>
    <td className="p-2">{row.ballot_result || '—'}{!row.valid && <p className="text-rose-700">Row {row.row_number}. {row.errors.join(' ')}</p>}</td>
    </tr>)}</tbody>
    </table>
    </div>
    </section>}<section className="rounded-2xl border bg-white p-5">
    <h2 className="font-bold">Import history</h2>{history.length===0?<p className="mt-3 text-sm text-slate-500">No ballot files uploaded.</p>:<div className="mt-3 overflow-x-auto">
    <table className="w-full text-sm">
    <tbody>{history.map(h=>
    <tr key={h.id} className="border-t">
    <td className="p-2">{h.original_filename}</td>
    <td className="p-2">{h.uploader?.name}</td>
    <td className="p-2">{h.status}</td>
    <td className="p-2">{h.valid_rows} valid / {h.invalid_rows} invalid</td>
    <td className="p-2 text-xs">{new Date(h.created_at).toLocaleString()}</td>
    </tr>)}</tbody>
    </table>
    </div>}</section>
    </div></DashboardLayout>;
}
