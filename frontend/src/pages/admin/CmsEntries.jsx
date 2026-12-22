import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Trash2, X, Save } from 'lucide-react';
import api from '../../servicess/api';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../context/AuthContext';

const collectionConfig = {
    faqs: {
        title: 'FAQs',
        subtitle: 'Create and order English and Urdu frequently asked questions.',
        endpoint: '/api/admin/cms/faqs',
        fields: [
            { name: 'question_en', label: 'Question (English)', required: true },
            { name: 'question_ur', label: 'Question (Urdu)', rtl: true },
            { name: 'answer_en', label: 'Answer (English)', required: true, multiline: true },
            { name: 'answer_ur', label: 'Answer (Urdu)', rtl: true, multiline: true },
        ],
        primaryField: 'question_en',
    },
    announcements: {
        title: 'Announcements',
        subtitle: 'Publish bilingual announcements and optionally schedule their visibility.',
        endpoint: '/api/admin/cms/announcements',
        fields: [
            { name: 'title_en', label: 'Title (English)', required: true },
            { name: 'title_ur', label: 'Title (Urdu)', rtl: true },
            { name: 'content_en', label: 'Announcement (English)', required: true, multiline: true },
            { name: 'content_ur', label: 'Announcement (Urdu)', rtl: true, multiline: true },
        ],
        primaryField: 'title_en',
        scheduling: true,
    },
};

function emptyEntry(type) {
    return {
        ...Object.fromEntries(collectionConfig[type].fields.map(({ name }) => [name, ''])),
        sort_order: 0,
        is_active: true,
        published_at: '',
        expires_at: '',
    };
}

function toDateTimeInput(value) {
    if (!value) return '';
    const localDate = new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 16);
}

export default function CmsEntries({ type }) {
    const { hasPermission } = useAuth();
    const canCreate = hasPermission('cms:create') || hasPermission('cms:pages');
    const canUpdate = hasPermission('cms:update') || hasPermission('cms:pages');
    const canDelete = hasPermission('cms:delete') || hasPermission('cms:pages');
    const config = collectionConfig[type];
    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editingEntry, setEditingEntry] = useState(null);
    const [form, setForm] = useState(() => emptyEntry(type));

    const fetchEntries = useCallback(async () => {
        try {
            const response = await api.get(config.endpoint);
            setEntries(response.data.data || []);
        } catch (requestError) {
            setError(requestError.response?.data?.message || `Unable to load ${config.title.toLowerCase()}.`);
        } finally {
            setLoading(false);
        }
    }, [config.endpoint, config.title]);

    useEffect(() => {
        let isCurrent = true;

        async function loadEntries() {
            try {
                const response = await api.get(config.endpoint);
                if (isCurrent) setEntries(response.data.data || []);
            } catch (requestError) {
                if (isCurrent) {
                    setError(requestError.response?.data?.message || `Unable to load ${config.title.toLowerCase()}.`);
                }
            } finally {
                if (isCurrent) setLoading(false);
            }
        }

        loadEntries();
        return () => {
            isCurrent = false;
        };
    }, [config.endpoint, config.title]);

    const openCreate = () => {
        setEditingEntry(null);
        setForm(emptyEntry(type));
        setError('');
        setModalOpen(true);
    };

    const openEdit = (entry) => {
        setEditingEntry(entry);
        setForm({
            ...emptyEntry(type),
            ...Object.fromEntries(config.fields.map(({ name }) => [name, entry[name] || ''])),
            sort_order: entry.sort_order ?? 0,
            is_active: Boolean(entry.is_active),
            published_at: toDateTimeInput(entry.published_at),
            expires_at: toDateTimeInput(entry.expires_at),
        });
        setError('');
        setModalOpen(true);
    };

    const handleChange = (event) => {
        const { name, value, type: inputType, checked } = event.target;
        setForm((current) => ({
            ...current,
            [name]: inputType === 'checkbox' ? checked : value,
        }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        try {
            setSaving(true);
            setError('');
            setSuccess('');
            const payload = {
                ...form,
                sort_order: Number(form.sort_order),
                ...(config.scheduling && {
                    published_at: form.published_at ? new Date(form.published_at).toISOString() : null,
                    expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
                }),
            };
            if (editingEntry) {
                await api.put(`${config.endpoint}/${editingEntry.id}`, payload);
            } else {
                await api.post(config.endpoint, payload);
            }
            setModalOpen(false);
            setEditingEntry(null);
            setForm(emptyEntry(type));
            setSuccess(`${config.title.slice(0, -1)} ${editingEntry ? 'updated' : 'created'} successfully.`);
            await fetchEntries();
        } catch (requestError) {
            const firstError = Object.values(requestError.response?.data?.errors || {})[0]?.[0];
            setError(firstError || requestError.response?.data?.message || `Unable to save ${config.title.toLowerCase()}.`);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (entry) => {
        if (!window.confirm(`Delete "${entry[config.primaryField]}"?`)) return;
        try {
            setError('');
            setSuccess('');
            await api.delete(`${config.endpoint}/${entry.id}`);
            setSuccess(`${config.title.slice(0, -1)} deleted successfully.`);
            await fetchEntries();
        } catch (requestError) {
            setError(requestError.response?.data?.message || `Unable to delete ${config.title.toLowerCase()}.`);
        }
    };

    return (
        <DashboardLayout title={`CMS ${config.title}`} subtitle={config.subtitle}>
            <div className="space-y-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h2 className="text-xl font-bold text-slate-800">Manage {config.title}</h2>
                        <p className="mt-1 text-sm text-slate-500">{config.subtitle}</p>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => {
                            setLoading(true);
                            setError('');
                            fetchEntries();
                        }} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                            <RefreshCw className="size-4" /> Refresh
                        </button>
                        {canCreate && (
                            <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800">
                                <Plus className="size-4" /> Add {type === 'faqs' ? 'FAQ' : 'Announcement'}
                            </button>
                        )}
                    </div>
                </div>

                {success && <p role="status" className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{success}</p>}
                {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {loading ? (
                        <div className="p-10 text-center text-sm text-slate-500">Loading {config.title.toLowerCase()}…</div>
                    ) : entries.length === 0 ? (
                        <div className="p-10 text-center text-sm text-slate-500">No {config.title.toLowerCase()} have been created yet.</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[600px] text-left text-sm">
                                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="px-5 py-4">Content</th>
                                        <th className="px-5 py-4">Order</th>
                                        <th className="px-5 py-4">Status</th>
                                        <th className="px-5 py-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {entries.map((entry) => (
                                        <tr key={entry.id}>
                                            <td className="max-w-xl px-5 py-4">
                                                <p className="truncate font-semibold text-slate-800">{entry[config.primaryField]}</p>
                                                <p className="mt-1 truncate text-xs text-slate-500">
                                                    {entry[type === 'faqs' ? 'question_ur' : 'title_ur'] || entry[type === 'faqs' ? 'answer_en' : 'content_en']}
                                                </p>
                                            </td>
                                            <td className="px-5 py-4 text-slate-600">{entry.sort_order}</td>
                                            <td className="px-5 py-4">
                                                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${entry.is_active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'}`}>
                                                    {entry.is_active ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4">
                                                <div className="flex justify-end gap-2">
                                                    {canUpdate && <button onClick={() => openEdit(entry)} aria-label="Edit entry" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"><Pencil className="size-4" /></button>}
                                                    {canDelete && <button onClick={() => handleDelete(entry)} aria-label="Delete entry" className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"><Trash2 className="size-4" /></button>}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {modalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
                        <div className="my-6 w-full max-w-3xl rounded-2xl bg-white shadow-2xl">
                            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                                <h3 className="text-lg font-bold text-slate-800">
                                    {editingEntry ? 'Edit' : 'Add'} {type === 'faqs' ? 'FAQ' : 'Announcement'}
                                </h3>
                                <button onClick={() => setModalOpen(false)} aria-label="Close dialog" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="size-5" /></button>
                            </div>
                            <form onSubmit={handleSubmit} className="space-y-5 p-6">
                                <div className="grid gap-5 md:grid-cols-2">
                                    {config.fields.map((field) => {
                                        const Input = field.multiline ? 'textarea' : 'input';
                                        return (
                                            <label key={field.name} className="block text-sm font-semibold text-slate-700">
                                                <span className="mb-1.5 block">{field.label}{field.required ? ' *' : ''}</span>
                                                <Input
                                                    name={field.name}
                                                    value={form[field.name]}
                                                    onChange={handleChange}
                                                    required={field.required}
                                                    dir={field.rtl ? 'rtl' : 'ltr'}
                                                    rows={field.multiline ? 4 : undefined}
                                                    className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-normal outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                                                />
                                            </label>
                                        );
                                    })}
                                </div>
                                {config.scheduling && (
                                    <div className="grid gap-5 sm:grid-cols-2">
                                        <label className="block text-sm font-semibold text-slate-700">
                                            Publish at (optional)
                                            <input type="datetime-local" name="published_at" value={form.published_at} onChange={handleChange} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-normal" />
                                        </label>
                                        <label className="block text-sm font-semibold text-slate-700">
                                            Expires at (optional)
                                            <input type="datetime-local" name="expires_at" value={form.expires_at} onChange={handleChange} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-normal" />
                                        </label>
                                    </div>
                                )}
                                <div className="grid gap-5 sm:grid-cols-2">
                                    <label className="block text-sm font-semibold text-slate-700">
                                        Display order
                                        <input type="number" min="0" name="sort_order" value={form.sort_order} onChange={handleChange} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-normal" />
                                    </label>
                                    <label className="flex items-center gap-2 pt-7 text-sm font-semibold text-slate-700">
                                        <input type="checkbox" name="is_active" checked={form.is_active} onChange={handleChange} />
                                        Active on the public website
                                    </label>
                                </div>
                                {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
                                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                                    <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
                                    <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">
                                        <Save className="size-4" /> {saving ? 'Saving…' : 'Save'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
}
