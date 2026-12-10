import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import CaptchaField from '../components/CaptchaField';
import { Field, TextareaField } from '../components/FormFields';
import LocationFields from '../components/LocationFields';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCaptcha } from '../hooks/useCaptcha';
import { applyLocationFieldChange, extractApiErrors } from '../utils/locationHelpers';

const initialForm = {
    name: '',
    email: '',
    phone: '',
    password: '',
    password_confirmation: '',
    country: '',
    province_id: '',
    division_id: '',
    district_id: '',
    tehsil_id: '',
    current_address: '',
    permanent_address: '',
};

export default function Register() {
    const { register } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();
    const {
        captchaImg,
        captchaKey,
        captchaValue,
        setCaptchaValue,
        captchaLoading,
        refreshCaptcha,
    } = useCaptcha();

    const [form, setForm] = useState(initialForm);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const [sameAddress, setSameAddress] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => {
            const updated = applyLocationFieldChange(prev, name, value);
            if (name === 'current_address' && sameAddress) {
                updated.permanent_address = value;
            }
            return updated;
        });
        setErrors((prev) => ({ ...prev, [name]: [] }));
        if (name === 'current_address' && sameAddress) {
            setErrors((prev) => ({ ...prev, permanent_address: [] }));
        }
        setMessage('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrors({});
        setMessage('');
        setLoading(true);

        try {
            await register({
                ...form,
                captcha: captchaValue,
                captcha_key: captchaKey,
            });

            toast.success('Registration successful! Welcome to Job Portal.');
            navigate('/dashboard', { replace: true });
        } catch (error) {
            const parsed = extractApiErrors(error, 'Registration failed. Please try again.');
            setErrors(parsed.fieldErrors);
            if (parsed.bannerMessage && Object.keys(parsed.fieldErrors).length === 0) {
                setMessage(parsed.bannerMessage);
            }
            refreshCaptcha();
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthShell
            eyebrow="BUILD YOUR FUTURE"
            heading="Find work that moves you forward."
            description="Create your profile to connect with opportunities and take the next step in your career."
            highlights={[
                {
                    title: 'One profile, more possibilities',
                    subtitle: 'Share your details once and get started.',
                },
                {
                    title: 'Made for your next move',
                    subtitle: 'Keep your experience and contact details together.',
                },
            ]}
            topAction={
                <Link
                    to="/login"
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-700/40 hover:text-teal-700 sm:text-sm"
                >
                    Sign in
                </Link>
            }
        >
            <div className="mb-7">
                <span className="text-[11px] font-bold tracking-[0.17em] text-teal-700">GET STARTED</span>
                <h2
                    className="mb-1 mt-2 text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl"
                    id="registration-title"
                >
                    Create your account
                </h2>
                <p className="m-0 text-sm leading-6 text-slate-500">
                    Fill in your details to join the Job Portal.
                </p>
            </div>

            {message && (
                <div
                    className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800"
                    role="status"
                >
                    {message}
                </div>
            )}

            <form className="space-y-7" onSubmit={handleSubmit}>
                <section>
                    <h3 className="mb-4 flex items-center gap-3 text-sm font-bold text-slate-700 after:h-px after:flex-1 after:bg-slate-100">
                        Personal details
                    </h3>
                    <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
                        <Field
                            label="Full name"
                            name="name"
                            value={form.name}
                            onChange={handleChange}
                            errors={errors}
                            required
                            autoComplete="name"
                        />
                        <Field
                            label="Email address"
                            name="email"
                            type="email"
                            value={form.email}
                            onChange={handleChange}
                            errors={errors}
                            required
                            autoComplete="email"
                        />
                        <Field
                            label="Phone number"
                            name="phone"
                            type="tel"
                            value={form.phone}
                            onChange={handleChange}
                            errors={errors}
                            required
                            autoComplete="tel"
                        />
                    </div>
                </section>

                <section>
                    <h3 className="mb-4 flex items-center gap-3 text-sm font-bold text-slate-700 after:h-px after:flex-1 after:bg-slate-100">
                        Login security
                    </h3>
                    <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
                        <Field
                            label="Password"
                            name="password"
                            type="password"
                            value={form.password}
                            onChange={handleChange}
                            errors={errors}
                            required
                            autoComplete="new-password"
                        />
                        <Field
                            label="Confirm password"
                            name="password_confirmation"
                            type="password"
                            value={form.password_confirmation}
                            onChange={handleChange}
                            errors={errors}
                            required
                            autoComplete="new-password"
                        />
                    </div>
                </section>

                <section>
                    <h3 className="mb-4 flex items-center gap-3 text-sm font-bold text-slate-700 after:h-px after:flex-1 after:bg-slate-100">
                        Location
                    </h3>
                    <LocationFields form={form} onChange={handleChange} errors={errors} />
                </section>

                <section>
                    <h3 className="mb-4 flex items-center gap-3 text-sm font-bold text-slate-700 after:h-px after:flex-1 after:bg-slate-100">
                        Address details
                    </h3>
                    <label className="mb-4 inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-600">
                        <input
                            type="checkbox"
                            checked={sameAddress}
                            onChange={(e) => {
                                const checked = e.target.checked;
                                setSameAddress(checked);
                                if (checked) {
                                    setForm((prev) => ({
                                        ...prev,
                                        permanent_address: prev.current_address,
                                    }));
                                }
                                setErrors((prev) => ({ ...prev, permanent_address: [] }));
                            }}
                            className="size-4 accent-teal-700"
                        />
                        <span>Permanent address is the same as current address</span>
                    </label>
                    <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
                        <TextareaField
                            label="Current address"
                            name="current_address"
                            value={form.current_address}
                            onChange={handleChange}
                            errors={errors}
                            autoComplete="street-address"
                        />
                        <TextareaField
                            label="Permanent address"
                            name="permanent_address"
                            value={form.permanent_address}
                            onChange={handleChange}
                            errors={errors}
                            disabled={sameAddress}
                        />
                    </div>
                </section>

                <CaptchaField
                    captchaImg={captchaImg}
                    captchaValue={captchaValue}
                    onChange={(e) => {
                        setCaptchaValue(e.target.value);
                        setErrors((prev) => ({ ...prev, captcha: [] }));
                    }}
                    onRefresh={refreshCaptcha}
                    loading={captchaLoading}
                    errors={errors}
                />

                <div>
                    <button
                        className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait disabled:opacity-70"
                        type="submit"
                        disabled={loading}
                    >
                        {loading ? 'Creating account...' : 'Create account'}
                        {!loading && (
                            <span aria-hidden="true" className="text-lg font-normal">
                                →
                            </span>
                        )}
                    </button>
                    <p className="mb-0 mt-3 text-center text-xs leading-5 text-slate-500">
                        Already have an account?{' '}
                        <Link to="/login" className="font-semibold text-teal-700 hover:underline">
                            Sign in here
                        </Link>
                    </p>
                </div>
            </form>
        </AuthShell>
    );
}
