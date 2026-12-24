import { useEffect, useMemo, useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api from '../../servicess/api';

const emptyAssign = { solar_system_id: '', scheduled_date: '', remarks: '' };

export default function InstallationManagement() {
    const { hasPermission } = useAuth();
    const { toast } = useToast();
    const [summary, setSummary] = useState([]);
    const [districts, setDistricts] = useState([]);
    const [applications, setApplications] = useState([]);
    const [users, setUsers] = useState([]);
    const [districtId, setDistrictId] = useState('');
    const [loading, setLoading] = useState(true);
    const [assigning, setAssigning] = useState(null);
    const [assignForm, setAssignForm] = useState(emptyAssign);
    const [statusEdit, setStatusEdit] = useState(null);
    const [inventory, setInventory] = useState(null);
    const [availableSystems, setAvailableSystems] = useState([]);
    const [reassigning, setReassigning] = useState(null);
    const [reassignForm, setReassignForm] = useState({solar_system_id:'',reason:''});

    const selectedDistrict = useMemo(() => summary.find((row) => String(row.district_id) === String(districtId)), [summary, districtId]);
    const dcos = users.filter((user) => user.role_names?.includes('district-manager'));

    const load = async () => {
        setLoading(true);
        try {
            const params = districtId ? { district_id: districtId } : {};
            const [dashboard, applicants, inventoryResponse, districtsResponse] = await Promise.all([
                api.get('/api/admin/installations/dashboard', { params }),
                api.get('/api/admin/installations/applicants', { params: { ...params, per_page: 100 } }),
                api.get('/api/admin/inventory/dashboard', { params }),
                api.get('/api/admin/installations/districts'),
            ]);
            setSummary(dashboard.data.data || []);
            setApplications(applicants.data.data?.data || []);
            setInventory(inventoryResponse.data.data || null);
            setDistricts(districtsResponse.data.data || []);
        } catch (error) { toast.error?.(error.response?.data?.message || 'Unable to load installation management.'); }
        finally { setLoading(false); }
    };

    useEffect(() => {
        const timer = setTimeout(load, 0);
        return () => clearTimeout(timer);
    }, [districtId]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        if (hasPermission('district-managers:manage')) api.get('/api/admin/users', { params: { per_page: 100 } }).then((r) => setUsers(r.data.data?.data || r.data.data || [])).catch(() => setUsers([]));
    }, [hasPermission]);

    const saveAllocation = async (district, value) => {
        try { await api.put(`/api/admin/districts/${district.district_id}/seat-allocation`, { approved_seats: Number(value) }); window.dispatchEvent(new Event('solar-installations-updated')); toast.success?.('Seat allocation updated.'); await load(); }
        catch (error) { toast.error?.(error.response?.data?.errors?.approved_seats?.[0] || 'Allocation could not be updated.'); }
    };
    const assignManager = async (district, managerId) => {
        if (!managerId) return;
        try { await api.post(`/api/admin/districts/${district.district_id}/manager`, { manager_id: Number(managerId) }); toast.success?.('District manager assigned.'); await load(); }
        catch (error) { toast.error?.(error.response?.data?.errors?.manager_id?.[0] || 'Manager could not be assigned.'); }
    };
    const assignSystem = async (event) => {
        event.preventDefault();
        try { await api.post(`/api/admin/installations/applications/${assigning.id}/assign`, assignForm); window.dispatchEvent(new Event('solar-installations-updated')); toast.success?.('Solar system assigned.'); setAssigning(null); setAssignForm(emptyAssign); await load(); }
        catch (error) { toast.error?.(Object.values(error.response?.data?.errors || {})[0]?.[0] || 'System could not be assigned.'); }
    };
    const openAssignment = async (application) => {
        try {
            const response = await api.get('/api/admin/inventory/available', { params: { district_id: application.district_id } });
            setAvailableSystems(response.data.data || []);
            setAssignForm(emptyAssign);
            setAssigning(application);
        } catch (error) { toast.error?.(error.response?.data?.message || 'Unable to load available solar systems.'); }
    };
    const openReassignment = async (application) => {
        try {
            const response=await api.get('/api/admin/inventory/available',{params:{district_id:application.district_id}});
            setAvailableSystems(response.data.data||[]); setReassignForm({solar_system_id:'',reason:''}); setReassigning(application);
        } catch(error){toast.error?.(error.response?.data?.message||'Unable to load replacement systems.');}
    };
    const reassignSystem = async (event) => {
        event.preventDefault();
        try { await api.patch(`/api/admin/installations/${reassigning.installation.id}/reassign-system`,reassignForm); window.dispatchEvent(new Event('solar-installations-updated')); toast.success?.('Physical system replaced and history recorded.'); setReassigning(null); await load(); }
        catch(error){toast.error?.(Object.values(error.response?.data?.errors||{})[0]?.[0]||'System could not be replaced.');}
    };
    const updateStatus = async (event) => {
        event.preventDefault();
        try { await api.patch(`/api/admin/installations/${statusEdit.id}/status`, statusEdit); toast.success?.('Installation status updated.'); setStatusEdit(null); await load(); }
        catch (error) { toast.error?.(Object.values(error.response?.data?.errors || {})[0]?.[0] || 'Status could not be updated.'); }
    };

    return <DashboardLayout title="Solar Installation Management">
        <div className="mx-auto max-w-7xl space-y-6">
            <div className="rounded-2xl bg-[#5046E5] p-6 text-white">
                <h2 className="text-2xl font-bold">District installations</h2><p className="mt-1 text-sm text-white/80">Allocate seats, assign DCOs and track every selected applicant through completion.</p>
            </div>
            <div className="flex items-center gap-3 rounded-xl border bg-white p-4">
                <label className="text-sm font-semibold">District</label>
                <select className="rounded-lg border px-3 py-2 text-sm" value={districtId} onChange={(e) => setDistrictId(e.target.value)}>
                    <option value="">All authorized districts</option>{districts.map((district) => <option key={district.Id} value={district.Id}>{district.district_name}</option>)}
                </select>
            </div>
            {inventory && <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <InventoryStat label="Total inventory" value={inventory.total_systems}/><InventoryStat label="District allocated" value={inventory.allocated_to_districts}/><InventoryStat label="Assigned" value={inventory.assigned_systems}/><InventoryStat label="Unassigned" value={inventory.unassigned_systems}/><InventoryStat label="Unallocated pool" value={inventory.unallocated_inventory}/><InventoryStat label="Completed" value={`${inventory.installation_progress}%`}/>
                {inventory.dummy_systems>0&&<p className="sm:col-span-2 lg:col-span-6 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Inventory currently contains {inventory.dummy_systems} dummy systems. Replace them when authorized procurement data is available.</p>}
            </section>}
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {summary.map((d) => <article key={d.district_id} className="rounded-2xl border bg-white p-5 shadow-sm">
                    <h3 className="font-bold text-slate-800">{d.district_name}</h3>
                    <div className="mt-3 grid grid-cols-5 gap-2 text-center text-xs"><Stat label="Allocated" value={d.allocated_seats}/><Stat label="Selected" value={d.selected_applicants}/><Stat label="Assigned" value={d.assigned_systems}/><Stat label="Remaining" value={d.remaining_seats}/><Stat label="Available" value={d.available_seats}/></div>
                    <p className="mt-3 text-xs text-slate-600">Completed: <b>{d.completed}</b> ({d.completion_percentage}%) · DCO: <b>{d.manager?.name || 'Unassigned'}</b></p>
                    {hasPermission('installation:allocate') && <AllocationEditor district={d} save={saveAllocation}/>} 
                    {hasPermission('district-managers:manage') && <select className="mt-2 w-full rounded-lg border px-2 py-2 text-xs" defaultValue="" onChange={(e)=>assignManager(d,e.target.value)}><option value="">Assign / reassign DCO…</option>{dcos.map((u)=><option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}</select>}
                </article>)}
            </div>
            <section className="overflow-hidden rounded-2xl border bg-white">
                <div className="border-b p-5"><h3 className="font-bold">Finalized selected applicants {selectedDistrict ? `— ${selectedDistrict.district_name}` : ''}</h3></div>
                {loading ? <p className="p-8 text-center text-sm text-slate-500">Loading…</p> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3 text-left">Applicant</th><th className="p-3 text-left">Application</th><th className="p-3 text-left">System</th><th className="p-3 text-left">Status</th><th className="p-3 text-left">Action</th></tr></thead><tbody>
                    {applications.map((app)=><tr key={app.id} className="border-t"><td className="p-3"><b>{app.user?.name}</b><div className="text-xs text-slate-500">{app.user?.district?.district_name} · {app.user?.phone}</div></td><td className="p-3 font-mono text-xs">{app.application_reference}</td><td className="p-3"><b>{app.installation?.solar_system?.serial_number||app.installation?.system_reference||'Not assigned'}</b>{app.installation?.solar_system?.model_name&&<div className="text-xs text-slate-500">{app.installation.solar_system.model_name}</div>}</td><td className="p-3"><span className="rounded-full bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700">{app.installation?.status || 'Pending Assignment'}</span></td><td className="p-3">{!app.installation ? <button className="rounded-lg bg-[#5046E5] px-3 py-1.5 text-xs font-semibold text-white" onClick={()=>openAssignment(app)}>Assign</button> : <div className="flex gap-2"><button className="rounded-lg border px-3 py-1.5 text-xs font-semibold" onClick={()=>setStatusEdit({id:app.installation.id,status:app.installation.status,scheduled_date:app.installation.scheduled_date?.slice(0,10)||'',remarks:'',completion_details:''})}>Update</button><button className="rounded-lg border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-700" onClick={()=>openReassignment(app)}>Replace unit</button></div>}</td></tr>)}
                    {!applications.length && <tr><td colSpan="5" className="p-8 text-center text-slate-500">No selected applicants found.</td></tr>}
                </tbody></table></div>}
            </section>
        </div>
        {assigning && <Modal title={`Assign physical system — ${assigning.application_reference}`} close={()=>setAssigning(null)}><form className="space-y-3" onSubmit={assignSystem}>
            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600"><b className="block text-sm text-slate-800">{assigning.user?.name}</b><span>{assigning.application_reference} · {assigning.user?.district?.district_name}</span></div>
            <label className="block text-sm font-semibold">Available solar system<select required className="mt-1 w-full rounded-lg border p-2 font-normal" value={assignForm.solar_system_id} onChange={(e)=>setAssignForm({...assignForm,solar_system_id:e.target.value})}><option value="">Select serial number and model…</option>{availableSystems.map(system=><option key={system.id} value={system.id}>{system.serial_number} — {system.model_name} ({system.capacity_kw} KW)</option>)}</select></label>
            {assignForm.solar_system_id&&(()=>{const system=availableSystems.find(item=>String(item.id)===String(assignForm.solar_system_id));return system?<div className="rounded-lg border border-violet-100 bg-violet-50 p-3 text-xs"><b>Confirmation summary</b><p>Applicant: {assigning.user?.name}</p><p>Application: {assigning.application_reference}</p><p>District: {assigning.user?.district?.district_name}</p><p>System: {system.serial_number} — {system.model_name}</p></div>:null;})()}
            {!availableSystems.length&&<p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">No unassigned physical systems are available in this district allocation.</p>}
            <Input label="Schedule date" type="date" value={assignForm.scheduled_date} set={(v)=>setAssignForm({...assignForm,scheduled_date:v})}/><Input label="Assignment reason / remarks" value={assignForm.remarks} set={(v)=>setAssignForm({...assignForm,remarks:v})}/><Submit disabled={!availableSystems.length}/></form></Modal>}
        {statusEdit && <Modal title="Update installation" close={()=>setStatusEdit(null)}><form className="space-y-3" onSubmit={updateStatus}><label className="block text-sm font-semibold">Status<select className="mt-1 w-full rounded-lg border p-2" value={statusEdit.status} onChange={(e)=>setStatusEdit({...statusEdit,status:e.target.value})}>{['Assigned','Scheduled','In Progress','Completed','On Hold','Cancelled'].map(s=><option key={s}>{s}</option>)}</select></label><Input label="Schedule date" type="date" value={statusEdit.scheduled_date} set={(v)=>setStatusEdit({...statusEdit,scheduled_date:v})}/><Input label="Remarks" value={statusEdit.remarks} set={(v)=>setStatusEdit({...statusEdit,remarks:v})}/><Input label="Completion details" value={statusEdit.completion_details} set={(v)=>setStatusEdit({...statusEdit,completion_details:v})}/><Submit/></form></Modal>}
        {reassigning&&<Modal title={`Replace unit — ${reassigning.application_reference}`} close={()=>setReassigning(null)}><form className="space-y-3" onSubmit={reassignSystem}><div className="rounded-lg bg-amber-50 p-3 text-xs">Current unit: <b>{reassigning.installation?.solar_system?.serial_number||reassigning.installation?.system_reference}</b>. It will return to this district's available pool.</div><label className="block text-sm font-semibold">Replacement system<select required className="mt-1 w-full rounded-lg border p-2 font-normal" value={reassignForm.solar_system_id} onChange={(e)=>setReassignForm({...reassignForm,solar_system_id:e.target.value})}><option value="">Select an available serial…</option>{availableSystems.map(system=><option key={system.id} value={system.id}>{system.serial_number} — {system.model_name}</option>)}</select></label><Input label="Reason (required, at least 10 characters)" required value={reassignForm.reason} set={(v)=>setReassignForm({...reassignForm,reason:v})}/><Submit disabled={!availableSystems.length}/></form></Modal>}
    </DashboardLayout>;
}

function Stat({label,value}) { return <div className="rounded-lg bg-slate-50 p-2"><b className="block text-base text-slate-800">{value}</b>{label}</div>; }
function InventoryStat({label,value}){return <div className="rounded-xl border bg-white p-4 shadow-sm"><b className="block text-xl text-slate-800">{value}</b><span className="text-xs text-slate-500">{label}</span></div>;}
function AllocationEditor({district,save}) { const [value,setValue]=useState(district.allocated_seats); return <div className="mt-3 flex gap-2"><input type="number" min="0" className="w-full rounded-lg border px-2 text-xs" value={value} onChange={(e)=>setValue(e.target.value)}/><button className="rounded-lg bg-slate-800 px-3 py-2 text-xs text-white" onClick={()=>save(district,value)}>Save seats</button></div>; }
function Modal({title,close,children}) { return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4"><div className="w-full max-w-md rounded-2xl bg-white p-6"><div className="mb-4 flex justify-between"><h3 className="font-bold">{title}</h3><button onClick={close}>✕</button></div>{children}</div></div>; }
function Input({label,type='text',value,set,required=false}) { return <label className="block text-sm font-semibold">{label}<input className="mt-1 w-full rounded-lg border p-2 font-normal" type={type} value={value} required={required} onChange={(e)=>set(e.target.value)}/></label>; }
function Submit({disabled=false}){return <button disabled={disabled} className="w-full rounded-lg bg-[#5046E5] px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Save</button>;}
