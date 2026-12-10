import { ArrowLeft, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Field } from '../components/FormFields';
import { useToast } from '../context/ToastContext';
import api from '../servicess/api';
import { extractApiErrors } from '../utils/locationHelpers';

export default function ForgotPassword() {
    const { toast } = useToast();
    const [email, setEmail] = useState('');
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrors({});
        setMessage('');
        setLoading(true);

        try {
            const response = await api.post('/api/forgot-password', { email });
            setMessage(response.data.message);
            toast.success('If an account matches that email, reset instructions are on the way.');
        } catch (error) {
            const parsed = extractApiErrors(error, 'Could not process password reset request.');
            setErrors(parsed.fieldErrors);
            if (parsed.bannerMessage && Object.keys(parsed.fieldErrors).length === 0) {
                toast.error(parsed.bannerMessage);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthShell
            eyebrow="ACCOUNT RECOVERY"
            heading="Reset access without the stress."
            description="Enter the email address associated with your Job Portal account to receive a secure, time-limited password reset link."
            highlights={[
                {
                    title: 'Time-limited tokens',
                    subtitle: 'Reset links expire automatically after 60 minutes for your security.',
                },
                {
                    title: 'Private and secure',
                    subtitle: 'Reset links are sent only to the email address on the account.',
                },
            ]}
            topAction={
                <Link
                    to="/login"
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-700/40 hover:text-teal-700 sm:text-sm"
                >
                    Back to sign in
                </Link>
            }
        >
            <div className="mb-7">
                <span className="text-[11px] font-bold tracking-[0.17em] text-teal-700">FORGOT PASSWORD</span>
                <h2 className="mb-1 mt-2 text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                    Recover your password
                </h2>
                <p className="m-0 text-sm leading-6 text-slate-500">
                    We will send a password reset link if an account matches your email.
                </p>
            </div>

            {message && (
                <div className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm leading-6 text-emerald-900">
                    <MailCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                    <div>
                        <p className="m-0 font-medium">{message}</p>
                    </div>
                </div>
            )}

            <form className="space-y-6" onSubmit={handleSubmit}>
                <Field
                    label="Account email address"
                    name="email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value);
                        setErrors({});
                    }}
                    errors={errors}
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                />

                <button
                    className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-teal-800 disabled:cursor-wait disabled:opacity-70"
                    type="submit"
                    disabled={loading}
                >
                    {loading ? 'Sending reset link...' : 'Send password reset link'}
                </button>
            </form>

            <div className="mt-6 border-t border-slate-100 pt-5">
                <Link
                    to="/login"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 transition hover:text-teal-700"
                >
                    <ArrowLeft className="size-3.5" />
                    <span>Return to Sign in</span>
                </Link>
            </div>
        </AuthShell>
    );
}
