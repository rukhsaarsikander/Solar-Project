
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    ArrowLeft,
    Plus,
    Pencil,
    Trash2,
    RefreshCw,
    X,
    Save,
    Eye,
    EyeOff,
    GripVertical,
} from 'lucide-react';

import api from '../../servicess/api';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../context/AuthContext';

const emptyForm = {
    section_key: '',
    heading_en: '',
    heading_ur: '',
    content_en: '',
    content_ur: '',
    data_en_text: '',
    data_ur_text: '',
    image: null,
    imagePreview: '',
    remove_image: false,
    sort_order: 0,
    is_active: true,
};

export default function CmsPageSections() {
    const { pageId } = useParams();
    const navigate = useNavigate();
    const { hasPermission } = useAuth();
    const canCreate = hasPermission('cms:create') || hasPermission('cms:pages');
    const canUpdate = hasPermission('cms:update') || hasPermission('cms:pages');
    const canDelete = hasPermission('cms:delete') || hasPermission('cms:pages');

    const [page, setPage] = useState(null);
    const [sections, setSections] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const [modalOpen, setModalOpen] = useState(false);
    const [editingSection, setEditingSection] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const previewUrlRef = useRef(null);

    const fetchSections = useCallback(async () => {
        try {
            const response = await api.get(`/api/admin/cms/pages/${pageId}`);

            setPage(response.data.data);
            setSections(response.data.data.sections || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to load page sections.'
            );
        } finally {
            setLoading(false);
        }
    }, [pageId]);

    useEffect(() => {
        let isCurrent = true;

        async function loadSections() {
            try {
                const response = await api.get(`/api/admin/cms/pages/${pageId}`);
                if (isCurrent) {
                    setPage(response.data.data);
                    setSections(response.data.data.sections || []);
                }
            } catch (requestError) {
                if (isCurrent) {
                    setError(requestError.response?.data?.message || 'Unable to load page sections.');
                }
            } finally {
                if (isCurrent) setLoading(false);
            }
        }

        loadSections();
        return () => {
            isCurrent = false;
        };
    }, [pageId]);

    useEffect(() => () => {
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    }, []);

    const openCreateModal = () => {
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
        setEditingSection(null);

        setForm({
            ...emptyForm,
            sort_order: sections.length + 1,
        });

        setError('');
        setModalOpen(true);
    };

    const openEditModal = (section) => {
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
        setEditingSection(section);

        setForm({
            section_key: section.section_key || '',
            heading_en: section.heading_en || '',
            heading_ur: section.heading_ur || '',
            content_en: section.content_en || '',
            content_ur: section.content_ur || '',
            data_en_text: section.data_en ? JSON.stringify(section.data_en, null, 2) : '',
            data_ur_text: section.data_ur ? JSON.stringify(section.data_ur, null, 2) : '',
            image: null,
            imagePreview: '',
            remove_image: false,
            sort_order: section.sort_order ?? 0,
            is_active: Boolean(section.is_active),
        });

        setError('');
        setModalOpen(true);
    };

    const handleChange = (event) => {
        const { name, value, type, checked } = event.target;
        if (type === 'file') {
            if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
            const file = event.target.files[0] || null;
            previewUrlRef.current = file ? URL.createObjectURL(file) : null;
            setForm((previous) => ({
                ...previous,
                image: file,
                imagePreview: previewUrlRef.current || '',
            }));
            return;
        }

        setForm((previous) => ({
            ...previous,
            [name]: type === 'checkbox' ? checked : value,
        }));
    };

    const parseSectionData = (value, label) => {
        if (!value.trim()) return null;

        let parsed;
        try {
            parsed = JSON.parse(value);
        } catch {
            throw new Error(`${label} must contain valid JSON.`);
        }
        if (!parsed || typeof parsed !== 'object') {
            throw new Error(`${label} must be a JSON object or array.`);
        }
        return parsed;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        try {
            setSaving(true);
            setError('');
            setSuccess('');

            const dataEn = parseSectionData(form.data_en_text, 'English section data');
            const dataUr = parseSectionData(form.data_ur_text, 'Urdu section data');
            const payload = new FormData();
            payload.append('section_key', form.section_key);
            payload.append('heading_en', form.heading_en);
            payload.append('heading_ur', form.heading_ur);
            payload.append('content_en', form.content_en);
            payload.append('content_ur', form.content_ur);
            payload.append('sort_order', String(Number(form.sort_order)));
            payload.append('is_active', form.is_active ? '1' : '0');
            payload.append('data_en', JSON.stringify(dataEn));
            payload.append('data_ur', JSON.stringify(dataUr));
            if (form.image) payload.append('image', form.image);
            if (form.remove_image) payload.append('remove_image', '1');

            if (editingSection) {
                payload.append('_method', 'PUT');
                await api.post(
                    `/api/admin/cms/pages/${pageId}/sections/${editingSection.id}`,
                    payload
                );

                setSuccess('Section updated successfully.');
            } else {
                await api.post(
                    `/api/admin/cms/pages/${pageId}/sections`,
                    payload
                );

                setSuccess('Section created successfully.');
            }

            setModalOpen(false);
            setEditingSection(null);
            if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
            previewUrlRef.current = null;
            setForm({ ...emptyForm });

            await fetchSections();
        } catch (err) {
            const validationErrors = err.response?.data?.errors;
            const firstValidationError = validationErrors
                ? Object.values(validationErrors)[0]?.[0]
                : null;

            setError(
                err.message?.includes('section data')
                    ? err.message
                    :
                firstValidationError ||
                err.response?.data?.message ||
                'Unable to save section.'
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (section) => {
        const confirmed = window.confirm(
            'Are you sure you want to delete this section?'
        );

        if (!confirmed) return;

        try {
            setError('');
            setSuccess('');

            await api.delete(
                `/api/admin/cms/pages/${pageId}/sections/${section.id}`
            );

            setSuccess('Section deleted successfully.');
            await fetchSections();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to delete section.'
            );
        }
    };

    const toggleSection = async (section) => {
        try {
            setError('');
            setSuccess('');

            await api.put(
                `/api/admin/cms/pages/${pageId}/sections/${section.id}`,
                {
                    is_active: !section.is_active,
                }
            );

            setSuccess(
                section.is_active
                    ? 'Section deactivated.'
                    : 'Section activated.'
            );

            await fetchSections();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to update section status.'
            );
        }
    };

    return (
        <DashboardLayout
            title="Page Sections"
            subtitle="Manage the content of your CMS page."
        >
            <div className="space-y-6">

                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <button
                            onClick={() => navigate('/admin/cms/pages')}
                            className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-teal-700 hover:text-teal-900"
                        >
                            <ArrowLeft className="size-4" />
                            Back to Pages
                        </button>

                        <h2 className="text-xl font-bold text-slate-800">
                            {page?.title_en || 'Page Sections'}
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            Add and organize English and Urdu content.
                        </p>
                    </div>

                    <div className="flex gap-2">
                        <button
                            onClick={() => {
                                setLoading(true);
                                setError('');
                                fetchSections();
                            }}
                            disabled={loading}
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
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
                                Add Section
                            </button>
                        )}
                    </div>
                </div>

                {/* Alerts */}
                {success && (
                    <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
                        {success}
                    </div>
                )}

                {error && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {/* Sections */}
                {loading ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                        Loading sections...
                    </div>
                ) : sections.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white px-5 py-14 text-center">
                        <Plus className="mx-auto mb-3 size-10 text-slate-300" />

                        <h3 className="font-semibold text-slate-700">
                            No sections available
                        </h3>

                        <p className="mt-1 text-sm text-slate-500">
                            Start adding content to this page.
                        </p>

                        {canCreate && (
                            <button
                                onClick={openCreateModal}
                                className="mt-4 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
                            >
                                Add First Section
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="space-y-4">
                        {sections.map((section, index) => (
                            <div
                                key={section.id}
                                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                            >
                                <div className="flex flex-col justify-between gap-4 sm:flex-row">
                                    <div className="flex gap-3">
                                        <div className="mt-1 text-slate-300">
                                            <GripVertical className="size-5" />
                                        </div>

                                        <div>
                                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                                Section {index + 1} · Order {section.sort_order}
                                            </p>

                                            <h3 className="mt-1 font-bold text-slate-800">
                                                {section.heading_en || 'Untitled Section'}
                                            </h3>

                                            <p className="mt-1 text-sm text-slate-500" dir="rtl">
                                                {section.heading_ur || 'اردو عنوان موجود نہیں'}
                                            </p>

                                            <p className="mt-3 line-clamp-2 text-sm text-slate-600">
                                                {section.content_en || 'No English description added.'}
                                            </p>

                                            {section.image_url && (
                                                <img
                                                    src={section.image_url}
                                                    alt=""
                                                    className="mt-3 h-16 w-24 rounded-lg object-cover"
                                                />
                                            )}

                                            <span
                                                className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                                                    section.is_active
                                                        ? 'bg-green-100 text-green-700'
                                                        : 'bg-slate-100 text-slate-600'
                                                }`}
                                            >
                                                {section.is_active ? 'Active' : 'Inactive'}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex items-start gap-2">
                                        {canUpdate && (
                                            <button
                                                onClick={() => openEditModal(section)}
                                                title="Edit section"
                                                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                                            >
                                                <Pencil className="size-4" />
                                            </button>
                                        )}

                                        {canUpdate && (
                                            <button
                                                onClick={() => toggleSection(section)}
                                                title={section.is_active ? 'Deactivate' : 'Activate'}
                                                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                                            >
                                                {section.is_active
                                                    ? <EyeOff className="size-4" />
                                                    : <Eye className="size-4" />
                                                }
                                            </button>
                                        )}

                                        {canDelete && (
                                            <button
                                                onClick={() => handleDelete(section)}
                                                title="Delete section"
                                                className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
                                            >
                                                <Trash2 className="size-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Create/Edit Modal */}
                {modalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
                        <div className="my-6 w-full max-w-3xl rounded-2xl bg-white shadow-2xl">
                            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                                <div>
                                    <h3 className="text-lg font-bold text-slate-800">
                                        {editingSection ? 'Edit Section' : 'Add New Section'}
                                    </h3>
                                    <p className="mt-1 text-xs text-slate-500">
                                        Add content in both languages.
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

                            <form onSubmit={handleSubmit} className="space-y-5 p-6">

                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Homepage section key (optional)
                                    </label>
                                    <input
                                        name="section_key"
                                        value={form.section_key}
                                        onChange={handleChange}
                                        maxLength={100}
                                        pattern="[A-Za-z0-9_-]*"
                                        placeholder="hero, about, consumers, portal, faq"
                                        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                                    />
                                    <p className="mt-1 text-xs text-slate-500">
                                        Use a key to connect this section to a homepage component.
                                    </p>
                                </div>

                                {/* English Heading */}
                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Heading (English)
                                    </label>

                                    <input
                                        name="heading_en"
                                        value={form.heading_en}
                                        onChange={handleChange}
                                        maxLength={255}
                                        placeholder="Enter English heading"
                                        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                                    />
                                </div>

                                {/* Urdu Heading */}
                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Heading (Urdu)
                                    </label>

                                    <input
                                        name="heading_ur"
                                        value={form.heading_ur}
                                        onChange={handleChange}
                                        dir="rtl"
                                        placeholder="اردو عنوان درج کریں"
                                        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                                    />
                                </div>

                                {/* English Content */}
                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Description (English)
                                    </label>

                                    <textarea
                                        name="content_en"
                                        value={form.content_en}
                                        onChange={handleChange}
                                        rows={4}
                                        placeholder="Enter English description"
                                        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                                    />
                                </div>

                                {/* Urdu Content */}
                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Description (Urdu)
                                    </label>

                                    <textarea
                                        name="content_ur"
                                        value={form.content_ur}
                                        onChange={handleChange}
                                        rows={4}
                                        dir="rtl"
                                        placeholder="اردو تفصیل درج کریں"
                                        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                                    />
                                </div>

                                {/* Image upload */}
                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Section image (optional, max 5 MB)
                                    </label>

                                    <input
                                        type="file"
                                        name="image"
                                        onChange={handleChange}
                                        accept="image/jpeg,image/png,image/webp,image/gif"
                                        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                                    />
                                    {(form.imagePreview || editingSection?.image_url) && (
                                        <img src={form.imagePreview || editingSection?.image_url} alt="Section preview" className="mt-3 h-32 max-w-full rounded-xl object-cover" />
                                    )}
                                    {editingSection?.image_path && (
                                        <label className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                                            <input
                                                type="checkbox"
                                                name="remove_image"
                                                checked={form.remove_image}
                                                onChange={handleChange}
                                            />
                                            Remove current image
                                        </label>
                                    )}
                                </div>

                                <div className="grid gap-5 md:grid-cols-2">
                                    <div>
                                        <label className="mb-1.5 block text-sm font-semibold text-slate-700">Structured content (English JSON)</label>
                                        <textarea
                                            name="data_en_text"
                                            value={form.data_en_text}
                                            onChange={handleChange}
                                            rows={7}
                                            placeholder={'{"benefits_heading":"Benefits","benefits":["Benefit one"]}'}
                                            className="w-full rounded-xl border border-slate-300 px-4 py-3 font-mono text-xs outline-none focus:border-teal-600"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-sm font-semibold text-slate-700">Structured content (Urdu JSON)</label>
                                        <textarea
                                            name="data_ur_text"
                                            value={form.data_ur_text}
                                            onChange={handleChange}
                                            rows={7}
                                            dir="rtl"
                                            placeholder={'{"benefits_heading":"فوائد","benefits":["فائدہ"]}'}
                                            className="w-full rounded-xl border border-slate-300 px-4 py-3 font-mono text-xs outline-none focus:border-teal-600"
                                        />
                                    </div>
                                    <p className="text-xs text-slate-500 md:col-span-2">
                                        Optional. Keep each value a JSON object or array. Leave blank to use the website fallback for this language.
                                    </p>
                                </div>

                                {/* Order and Status */}
                                <div className="grid gap-5 sm:grid-cols-2">
                                    <div>
                                        <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                            Display Order
                                        </label>

                                        <input
                                            type="number"
                                            name="sort_order"
                                            value={form.sort_order}
                                            onChange={handleChange}
                                            min="0"
                                            required
                                            className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600"
                                        />
                                    </div>

                                    <label className="flex items-center gap-3 self-end rounded-xl border border-slate-200 p-3">
                                        <input
                                            type="checkbox"
                                            name="is_active"
                                            checked={form.is_active}
                                            onChange={handleChange}
                                            className="size-4 accent-teal-700"
                                        />
                                        <span className="text-sm font-semibold text-slate-700">
                                            Active Section
                                        </span>
                                    </label>
                                </div>

                                {error && (
                                    <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                                        {error}
                                    </p>
                                )}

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
                                        {saving ? 'Saving...' : 'Save Section'}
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
