import { ArrowLeft, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../servicess/api';
import { useLanguage } from '../context/LanguageContext';
import AuthShell from './AuthShell';

const copy = {
    en: {
        eyebrow: 'PORTAL NOTICE',
        heading: 'Applicant access is temporarily closed.',
        description: 'Registration and applicant sign-in are currently unavailable. Please check back later for updates.',
        cardEyebrow: 'SERVICE UNAVAILABLE',
        cardTitle: 'Registration and sign-in are closed',
        cardDescription: 'The portal administrator has temporarily paused new registrations and applicant access.',
        reassurance: 'Your existing account and application information remain secure. Access will return when the portal reopens.',
        home: 'Return to homepage',
        admin: 'Administrator sign in',
        adminNote: 'CMS administrators can continue securely.',
        loading: 'Checking portal availability…',
    },
    ur: {
        eyebrow: 'پورٹل اطلاع',
        heading: 'درخواست گزاروں کی رسائی عارضی طور پر بند ہے۔',
        description: 'رجسٹریشن اور درخواست گزاروں کا لاگ اِن فی الحال دستیاب نہیں ہے۔ تازہ معلومات کے لیے بعد میں دوبارہ ملاحظہ کریں۔',
        cardEyebrow: 'سروس دستیاب نہیں',
        cardTitle: 'رجسٹریشن اور لاگ اِن بند ہیں',
        cardDescription: 'پورٹل منتظم نے نئی رجسٹریشن اور درخواست گزاروں کی رسائی عارضی طور پر روک دی ہے۔',
        reassurance: 'آپ کا موجودہ اکاؤنٹ اور درخواست کی معلومات محفوظ ہیں۔ پورٹل دوبارہ کھلنے پر رسائی بحال ہو جائے گی۔',
        home: 'مرکزی صفحے پر واپس جائیں',
        admin: 'منتظم لاگ اِن',
        adminNote: 'سی ایم ایس منتظمین محفوظ طریقے سے جاری رکھ سکتے ہیں۔',
        loading: 'پورٹل کی دستیابی چیک کی جا رہی ہے…',
    },
};

export default function AuthAccessGate({ mode, children }) {
    const { language } = useLanguage();
    const text = copy[language];
    const [enabled, setEnabled] = useState(null);
    const [adminAccess, setAdminAccess] = useState(false);

    useEffect(() => {
        let active = true;
        api.get('/api/public/settings')
            .then((response) => {
                if (active) setEnabled(response.data.data?.registration_login_enabled !== false);
            })
            .catch(() => {
                if (active) setEnabled(false);
            });
        return () => { active = false; };
    }, []);

    if (enabled === true || (mode === 'login' && adminAccess)) {
        return children;
    }

    return (
        <AuthShell
            eyebrow={text.eyebrow}
            heading={text.heading}
            description={text.description}
            highlights={[]}
            topAction={null}
        >
            {enabled === null ? (
                <div className="grid min-h-72 place-items-center text-center" role="status">
                    <div>
                        <span className="mx-auto block size-10 animate-spin rounded-full border-4 border-slate-200 border-t-[#5046E5]" />
                        <p className="mt-4 text-sm font-medium text-slate-600">{text.loading}</p>
                    </div>
                </div>
            ) : (
                <div className="py-3 text-center sm:py-6">
                    <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
                        <LockKeyhole className="size-8" aria-hidden="true" />
                    </span>
                    <p className="mt-6 text-[11px] font-bold tracking-[0.17em] text-amber-600">{text.cardEyebrow}</p>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">{text.cardTitle}</h2>
                    <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-600">{text.cardDescription}</p>

                    <div className="mx-auto mt-6 flex max-w-md items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-start">
                        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden="true" />
                        <p className="m-0 text-sm leading-6 text-slate-600">{text.reassurance}</p>
                    </div>

                    <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                        <Link to="/" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#5046E5] px-5 py-2.5 text-sm font-bold text-white no-underline transition hover:bg-[#4338CA]">
                            <ArrowLeft className="size-4" aria-hidden="true" />
                            {text.home}
                        </Link>
                        {mode === 'login' && (
                            <button type="button" onClick={() => setAdminAccess(true)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50">
                                <ShieldCheck className="size-4" aria-hidden="true" />
                                {text.admin}
                            </button>
                        )}
                    </div>
                    {mode === 'login' && <p className="mt-3 text-xs text-slate-400">{text.adminNote}</p>}
                </div>
            )}
        </AuthShell>
    );
}
