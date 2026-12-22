
import { useCallback, useEffect, useState } from 'react';
import {
    FileText,
    Plus,
    RefreshCw,
    Pencil,
    Trash2,
    Eye,
    EyeOff,
    X,
    Save,
    Layers,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import api from '../../servicess/api';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../context/AuthContext';

const emptyForm = {
    title_en: '',
    title_ur: '',
    slug: '',
    status: 'draft',
};

export default function CmsPages() {
    const navigate = useNavigate();
    const { hasPermission } = useAuth();
    const canCreate = hasPermission('cms:create') || hasPermission('cms:pages');
    const canUpdate = hasPermission('cms:update') || hasPermission('cms:pages');
    const canDelete = hasPermission('cms:delete') || hasPermission('cms:pages');

    const [pages, setPages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const [modalOpen, setModalOpen] = useState(false);
    const [editingPage, setEditingPage] = useState(null);
    const [form, setForm] = useState(emptyForm);

    const fetchPages = useCallback(async () => {
        try {
            const response = await api.get('/api/admin/cms/pages');
            setPages(response.data.data || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to load CMS pages. Please try again.'
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let isCurrent = true;

        async function loadPages() {
            try {
                const response = await api.get('/api/admin/cms/pages');
                if (isCurrent) setPages(response.data.data || []);
            } catch (requestError) {
                if (isCurrent) {
                    setError(
                        requestError.response?.data?.message ||
                        'Unable to load CMS pages. Please try again.'
                    );
                }
            } finally {
                if (isCurrent) setLoading(false);
            }
        }

        loadPages();
        return () => {
            isCurrent = false;
        };
    }, []);

    const openCreateModal = () => {
        setEditingPage(null);
        setForm({ ...emptyForm });
        setError('');
        setModalOpen(true);
    };

    const openEditModal = (page) => {
        setEditingPage(page);

        setForm({
            title_en: page.title_en || '',
            title_ur: page.title_ur || '',
            slug: page.slug || '',
            status: page.status || 'draft',
        });

        setError('');
        setModalOpen(true);
    };

    const handleFormChange = (event) => {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        try {
            setSaving(true);
            setError('');
            setSuccess('');

            if (editingPage) {
                await api.put(
                    `/api/admin/cms/pages/${editingPage.id}`,
                    form
                );

                setSuccess('CMS page updated successfully.');
            } else {
                await api.post('/api/admin/cms/pages', form);

                setSuccess('CMS page created successfully.');
            }

            setModalOpen(false);
            setForm({ ...emptyForm });
            setEditingPage(null);

            await fetchPages();
        } catch (err) {
            const validationErrors = err.response?.data?.errors;

            const firstValidationError = validationErrors
                ? Object.values(validationErrors)[0]?.[0]
                : null;

            setError(
                firstValidationError ||
                err.response?.data?.message ||
                'Something went wrong. Please try again.'
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (page) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${page.title_en}"?`
        );

        if (!confirmed) return;

        try {
            setError('');
            setSuccess('');

            await api.delete(`/api/admin/cms/pages/${page.id}`);

            setSuccess('CMS page deleted successfully.');

            await fetchPages();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to delete this page.'
            );
        }
    };

    const handlePublishToggle = async (page) => {
        const isPublished = page.status === 'published';
        const action = isPublished ? 'unpublish' : 'publish';

        try {
            setError('');
            setSuccess('');

            await api.patch(
                `/api/admin/cms/pages/${page.id}/${action}`
            );

            setSuccess(
                isPublished
                    ? 'Page moved to draft successfully.'
                    : 'Page published successfully.'
            );

            await fetchPages();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                `Unable to ${action} this page.`
            );
        }
    };

    const openSections = (page) => {
        navigate(`/admin/cms/pages/${page.id}/sections`);
    };

    return (
        <DashboardLayout
            title="CMS Pages"
            subtitle="Create and manage your website content."
        >
            <div className="space-y-6">

                {/* Page Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h2 className="text-xl font-bold text-slate-800">
                            Manage Pages
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            Manage English and Urdu website pages.
                        </p>
                    </div>

                    <div className="flex gap-2">
                        <button
                            onClick={() => {
                                setLoading(true);
                                setError('');
                                fetchPages();
                            }}
                            disabled={loading}
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                            <RefreshCw className="size-4" />
                            Refresh
                        </button>

                        {canCreate && (
                            <button
                                onClick={openCreateModal}
                                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
                            >
                                <Plus className="size-4" />
                                Create Page
                            </button>
                        )}
                    </div>
                </div>

                {/* Success Message */}
                {success && (
                    <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
                        {success}
                    </div>
                )}

                {/* Error Message */}
                {error && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {/* Pages Table */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-200 px-5 py-4">
                        <h3 className="font-bold text-slate-800">
                            Website Pages
                        </h3>
                    </div>

                    {loading ? (
                        <div className="p-10 text-center text-sm text-slate-500">
                            Loading CMS pages...
                        </div>
                    ) : pages.length === 0 ? (
                        <div className="flex flex-col items-center px-5 py-14 text-center">
                            <FileText className="mb-3 size-10 text-slate-300" />

                            <h3 className="font-semibold text-slate-700">
                                No pages created yet
                            </h3>

                            <p className="mt-1 text-sm text-slate-500">
                                Create your first page to start managing website content.
                            </p>

                            {canCreate && (
                                <button
                                    onClick={openCreateModal}
                                    className="mt-4 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                                >
                                    Create your first page
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[850px] text-left text-sm">
                                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="px-5 py-4">Page Title</th>
                                        <th className="px-5 py-4">Slug</th>
                                        <th className="px-5 py-4">Sections</th>
                                        <th className="px-5 py-4">Status</th>
                                        <th className="px-5 py-4 text-right">Actions</th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-slate-100">
                                    {pages.map((page) => (
                                        <tr
                                            key={page.id}
                                            className="hover:bg-slate-50/70"
                                        >
                                            <td className="px-5 py-4">
                                                <p className="font-semibold text-slate-800">
                                                    {page.title_en}
                                                </p>

                                                <p className="mt-1 text-xs text-slate-500">
                                                    {page.title_ur || 'No Urdu title'}
                                                </p>
                                            </td>

                                            <td className="px-5 py-4 text-slate-600">
                                                {page.slug}
                                            </td>

                                            <td className="px-5 py-4 text-slate-600">
                                                {page.sections?.length || 0}
                                            </td>

                                            <td className="px-5 py-4">
                                                <span
                                                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                                        page.status === 'published'
                                                            ? 'bg-green-100 text-green-700'
                                                            : 'bg-amber-100 text-amber-700'
                                                    }`}
                                                >
                                                    {page.status}
                                                </span>
                                            </td>

                                            <td className="px-5 py-4">
                                                <div className="flex justify-end gap-2">

                                                    {/* Manage Sections */}
                                                    <button
                                                        onClick={() => openSections(page)}
                                                        title="Manage sections"
                                                        className="rounded-lg border border-slate-200 p-2 text-teal-700 hover:bg-teal-50"
                                                    >
                                                        <Layers className="size-4" />
                                                    </button>

                                                    {/* Edit Page */}
                                                    {canUpdate && (
                                                        <button
                                                            onClick={() => openEditModal(page)}
                                                            title="Edit page"
                                                            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                                                        >
                                                            <Pencil className="size-4" />
                                                        </button>
                                                    )}

                                                    {/* Publish / Unpublish */}
                                                    {canUpdate && (
                                                        <button
                                                            onClick={() => handlePublishToggle(page)}
                                                            title={
                                                                page.status === 'published'
                                                                    ? 'Unpublish page'
                                                                    : 'Publish page'
                                                            }
                                                            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                                                        >
                                                            {page.status === 'published'
                                                                ? <EyeOff className="size-4" />
                                                                : <Eye className="size-4" />
                                                            }
                                                        </button>
                                                    )}

                                                    {/* Delete Page */}
                                                    {canDelete && (
                                                        <button
                                                            onClick={() => handleDelete(page)}
                                                            title="Delete page"
                                                            className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
                                                        >
                                                            <Trash2 className="size-4" />
                                                        </button>
                                                    )}

                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Create / Edit Modal */}
                {modalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                        <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl">

                            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                                <div>
                                    <h3 className="text-lg font-bold text-slate-800">
                                        {editingPage
                                            ? 'Edit CMS Page'
                                            : 'Create CMS Page'}
                                    </h3>

                                    <p className="mt-1 text-xs text-slate-500">
                                        Enter the page information below.
                                    </p>
                                </div>

                                <button
                                    onClick={() => setModalOpen(false)}
                                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                                    aria-label="Close modal"
                                >
                                    <X className="size-5" />
                                </button>
                            </div>

                            <form
                                onSubmit={handleSubmit}
                                className="space-y-5 p-6"
                            >
                                {/* English Title */}
                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Page Title (English) *
                                    </label>

                                    <input
                                        type="text"
                                        name="title_en"
                                        value={form.title_en}
                                        onChange={handleFormChange}
                                        required
                                        maxLength={255}
                                        placeholder="e.g. About Solar Scheme"
                                        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                                    />
                                </div>

                                {/* Urdu Title */}
                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Page Title (Urdu)
                                    </label>

                                    <input
                                        type="text"
                                        name="title_ur"
                                        value={form.title_ur}
                                        onChange={handleFormChange}
                                        dir="rtl"
                                        placeholder="اردو میں صفحے کا عنوان"
                                        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                                    />
                                </div>

                                {/* Slug */}
                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Page Slug *
                                    </label>

                                    <input
                                        type="text"
                                        name="slug"
                                        value={form.slug}
                                        onChange={handleFormChange}
                                        required
                                        maxLength={255}
                                        pattern="[A-Za-z0-9_-]+"
                                        placeholder="e.g. about-scheme"
                                        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                                    />

                                    <p className="mt-1 text-xs text-slate-500">
                                        Use English letters, numbers, hyphens or underscores.
                                    </p>
                                </div>

                                {/* Status */}
                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Status
                                    </label>

                                    <select
                                        name="status"
                                        value={form.status}
                                        onChange={handleFormChange}
                                        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                                    >
                                        <option value="draft">Draft</option>
                                        <option value="published">Published</option>
                                    </select>
                                </div>

                                {error && (
                                    <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                                        {error}
                                    </p>
                                )}

                                {/* Modal Buttons */}
                                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                                    <button
                                        type="button"
                                        onClick={() => setModalOpen(false)}
                                        className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                                    >
                                        <Save className="size-4" />
                                        {saving ? 'Saving...' : 'Save Page'}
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
