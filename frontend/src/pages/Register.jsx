import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import CaptchaField from '../components/CaptchaField';
import { Field, TextareaField } from '../components/FormFields';
import LocationFields from '../components/LocationFields';
import { AUTH_COPY, translateAuthMessage, validateAuthForm } from '../content/authTranslations';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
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
    const { language } = useLanguage();
    const copy = AUTH_COPY[language];
    const text = copy.register;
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
        const clientErrors = validateAuthForm(e.currentTarget);
        if (Object.keys(clientErrors).length > 0) {
            setErrors(clientErrors);
            return;
        }
        setLoading(true);

        try {
            const data = await register({
                ...form,
                captcha: captchaValue,
                captcha_key: captchaKey,
            });

            if (data.requires_verification || !data.token) {
                const verificationEmail = data.email || form.email;
                const verificationEmailQueued =
                    (data.verification_email_queued ?? data.verification_email_sent) !== false;
                const toastMessage =
                    language === 'ur'
                        ? translateAuthMessage(data.message, language)
                        : data.message || text.success;
                if (verificationEmailQueued) {
                    toast.success(toastMessage);
                } else {
                    toast.error(toastMessage);
                }
                navigate(`/verify-email?email=${encodeURIComponent(verificationEmail)}`, {
                    replace: true,
                    state: {
                        email: verificationEmail,
                        verificationEmailQueued,
                    },
                });
                return;
            }

            toast.success(text.success);
            navigate('/dashboard', { replace: true });
        } catch (error) {
            const parsed = extractApiErrors(error, AUTH_COPY.en.register.failure);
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
            eyebrow={text.eyebrow}
            heading={text.heading}
            description={text.description}
            highlights={[
                {
                    title: text.highlightOne,
                    subtitle: text.highlightOneText,
                },
                {
                    title: text.highlightTwo,
                    subtitle: text.highlightTwoText,
                },
            ]}
            topAction={
                <Link
                    to="/login"
                    className="rounded-full bg-[#5046E5] px-4 py-2 text-xs font-semibold text-white no-underline transition hover:bg-[#4338CA] sm:text-sm"
                >
                    {text.topAction}
                </Link>
            }
        >
            <div className="mb-7">
                <span className="text-[11px] font-bold tracking-[0.17em] text-[#5046E5]">{text.cardEyebrow}</span>
                <h2
                    className="mb-1 mt-2 text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl"
                    id="registration-title"
                >
                    {text.cardTitle}
                </h2>
                <p className="m-0 text-sm leading-6 text-slate-500">
                    {text.cardDescription}
                </p>
            </div>

            {message && (
                <div
                    className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800"
                    role="status"
                >
                    {translateAuthMessage(message, language, '', true)}
                </div>
            )}

            <form className="space-y-7" noValidate onSubmit={handleSubmit}>
                <section>
                    <h3 className="mb-4 flex items-center gap-3 text-sm font-bold text-slate-700 after:h-px after:flex-1 after:bg-slate-100">
                        {text.personalDetails}
                    </h3>
                    <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
                        <Field
                            label={text.name}
                            name="name"
                            value={form.name}
                            onChange={handleChange}
                            errors={errors}
                            required
                            autoComplete="name"
                            language={language}
                            variant="solar"
                        />
                        <Field
                            label={text.email}
                            name="email"
                            type="email"
                            value={form.email}
                            onChange={handleChange}
                            errors={errors}
                            required
                            autoComplete="email"
                            language={language}
                            variant="solar"
                        />
                        <Field
                            label={text.phone}
                            name="phone"
                            type="tel"
                            value={form.phone}
                            onChange={handleChange}
                            errors={errors}
                            required
                            autoComplete="tel"
                            language={language}
                            variant="solar"
                        />
                    </div>
                </section>

                <section>
                    <h3 className="mb-4 flex items-center gap-3 text-sm font-bold text-slate-700 after:h-px after:flex-1 after:bg-slate-100">
                        {text.security}
                    </h3>
                    <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
                        <Field
                            label={text.password}
                            name="password"
                            type="password"
                            value={form.password}
                            onChange={handleChange}
                            errors={errors}
                            required
                            autoComplete="new-password"
                            minLength={8}
                            language={language}
                            variant="solar"
                        />
                        <Field
                            label={text.passwordConfirmation}
                            name="password_confirmation"
                            type="password"
                            value={form.password_confirmation}
                            onChange={handleChange}
                            errors={errors}
                            required
                            autoComplete="new-password"
                            minLength={8}
                            language={language}
                            variant="solar"
                        />
                    </div>
                </section>

                <section>
                    <h3 className="mb-4 flex items-center gap-3 text-sm font-bold text-slate-700 after:h-px after:flex-1 after:bg-slate-100">
                        {text.location}
                    </h3>
                    <LocationFields form={form} onChange={handleChange} errors={errors} />
                </section>

                <section>
                    <h3 className="mb-4 flex items-center gap-3 text-sm font-bold text-slate-700 after:h-px after:flex-1 after:bg-slate-100">
                        {text.addressDetails}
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
                            className="size-4 accent-[#5046E5]"
                        />
                        <span>{text.sameAddress}</span>
                    </label>
                    <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
                        <TextareaField
                            label={text.currentAddress}
                            name="current_address"
                            value={form.current_address}
                            onChange={handleChange}
                            errors={errors}
                            autoComplete="street-address"
                            language={language}
                            variant="solar"
                        />
                        <TextareaField
                            label={text.permanentAddress}
                            name="permanent_address"
                            value={form.permanent_address}
                            onChange={handleChange}
                            errors={errors}
                            disabled={sameAddress}
                            language={language}
                            variant="solar"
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
                        className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-[#5046E5] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#4338CA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5046E5] disabled:cursor-wait disabled:opacity-70"
                        type="submit"
                        disabled={loading}
                    >
                        {loading ? text.submitting : text.submit}
                        {!loading && (
                            <span aria-hidden="true" className="text-lg font-normal">
                                {language === 'ur' ? '←' : '→'}
                            </span>
                        )}
                    </button>
                    <p className="mb-0 mt-3 text-center text-xs leading-5 text-slate-500">
                        {text.existingAccount}{' '}
                        <Link to="/login" className="font-semibold text-[#5046E5] hover:underline">
                            {text.signInHere}
                        </Link>
                    </p>
                </div>
            </form>
        </AuthShell>
    );
}
