import { KeyRound, Lock, RefreshCw, ShieldAlert, ShieldCheck, ShieldOff } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { TWO_FACTOR_COPY } from '../content/twoFactorTranslations';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import api from '../servicess/api';
import { extractApiErrors } from '../utils/locationHelpers';
import RecoveryCodesCard from './RecoveryCodesCard';
import TwoFactorSetup from './TwoFactorSetup';

export default function SecuritySettings({ onStatusUpdated }) {
    const { setUser } = useAuth();
    const { language } = useLanguage();
    const { toast } = useToast();
    const t = TWO_FACTOR_COPY[language].profile;

    const [status, setStatus] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showSetup, setShowSetup] = useState(false);
    const [trustedDevices, setTrustedDevices] = useState([]);

    const [regenPassword, setRegenPassword] = useState('');
    const [regenError, setRegenError] = useState('');
    const [regenerating, setRegenerating] = useState(false);
    const [newRecoveryCodes, setNewRecoveryCodes] = useState(null);

    const [disablePassword, setDisablePassword] = useState('');
    const [disableError, setDisableError] = useState('');
    const [disabling, setDisabling] = useState(false);

    const loadStatus = useCallback(async () => {
        try {
            const response = await api.get('/api/2fa/status');
            setStatus(response.data);
        } catch (error) {
            console.error('Failed to load 2FA status:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    const loadTrustedDevices = useCallback(() => {
        api.get('/api/trusted-devices').then(({ data }) => setTrustedDevices(data.data || [])).catch(() => setTrustedDevices([]));
    }, []);

    useEffect(() => {
        let active = true;
        api.get('/api/2fa/status')
            .then((response) => {
                if (active) setStatus(response.data);
            })
            .catch((error) => {
                console.error('Failed to load 2FA status:', error);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => { loadTrustedDevices(); }, [loadTrustedDevices]);

    const handleRegenerateCodes = async (e) => {
        e.preventDefault();
        setRegenError('');
        setRegenerating(true);

        try {
            const response = await api.post('/api/2fa/recovery-codes/regenerate', {
                current_password: regenPassword,
            });
            setNewRecoveryCodes(response.data.recovery_codes || []);
            setRegenPassword('');
            toast.success(response.data.message || 'Recovery codes regenerated.');
            loadStatus();
            if (onStatusUpdated) onStatusUpdated();
        } catch (error) {
            const parsed = extractApiErrors(error, 'Failed to regenerate recovery codes.');
            setRegenError(
                parsed.fieldErrors?.current_password?.[0] || parsed.bannerMessage || 'Failed to regenerate codes.'
            );
        } finally {
            setRegenerating(false);
        }
    };

    const handleDisable = async (e) => {
        e.preventDefault();
        setDisableError('');
        setDisabling(true);

        try {
            const response = await api.post('/api/2fa/disable', {
                current_password: disablePassword,
            });
            if (response.data.user) {
                setUser(response.data.user);
            }
            setDisablePassword('');
            setNewRecoveryCodes(null);
            toast.success(response.data.message || 'Two-factor authentication disabled.');
            loadStatus();
            if (onStatusUpdated) onStatusUpdated();
        } catch (error) {
            const parsed = extractApiErrors(error, 'Failed to disable two-factor authentication.');
            setDisableError(
                parsed.fieldErrors?.current_password?.[0] || parsed.bannerMessage || 'Failed to disable 2FA.'
            );
        } finally {
            setDisabling(false);
        }
    };

    if (loading) {
        return (
            <div className="py-8 text-center text-sm text-slate-500">
                <div className="mx-auto mb-3 size-7 animate-spin rounded-full border-4 border-teal-200 border-t-teal-700" />
            </div>
        );
    }

    const enabled = Boolean(status?.two_factor_enabled);
    const required = Boolean(status?.two_factor_required);
    const globalEnabled = Boolean(status?.global_enabled);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                        {enabled ? (
                            <ShieldCheck className="size-5 text-emerald-600" />
                        ) : (
                            <ShieldAlert className="size-5 text-amber-600" />
                        )}
                        <h3 className="text-base font-bold text-slate-800">{t.title}</h3>
                    </div>
                    <p className="text-xs leading-5 text-slate-600">{t.subtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${
                            enabled
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                        }`}
                    >
                        {t.statusLabel}: {enabled ? t.statusEnabled : t.statusDisabled}
                    </span>
                    {required && (
                        <span className="inline-flex items-center rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-800">
                            {t.mandatoryBadge}
                        </span>
                    )}
                </div>
            </div>

            {!globalEnabled && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
                    {t.globalDisabledNotice}
                </div>
            )}

            {!enabled && !showSetup && (
                <div>
                    <button
                        type="button"
                        onClick={() => setShowSetup(true)}
                        className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-teal-800"
                    >
                        <ShieldCheck className="size-4" />
                        <span>{t.enableButton}</span>
                    </button>
                </div>
            )}

            {showSetup && (
                <TwoFactorSetup
                    onCancel={() => setShowSetup(false)}
                    onConfirmed={(payload) => {
                        if (payload?.user) {
                            setUser(payload.user);
                        }
                        setShowSetup(false);
                        loadStatus();
                        if (onStatusUpdated) onStatusUpdated();
                    }}
                />
            )}

            {enabled && (
                <div className="space-y-6">
                    {status?.trusted_devices_enabled && (
                        <div className="rounded-2xl border border-slate-200 bg-white p-5">
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <h4 className="text-sm font-bold text-slate-800">Trusted devices</h4>
                                    <p className="mt-1 text-xs text-slate-500">These devices can skip the 2FA code after your password is accepted.</p>
                                </div>
                                {trustedDevices.length > 0 && <button type="button" className="text-xs font-semibold text-rose-700" onClick={async () => { await api.delete('/api/trusted-devices'); setTrustedDevices([]); }}>Revoke all</button>}
                            </div>
                            <div className="mt-4 space-y-2">
                                {trustedDevices.length === 0 && <p className="text-xs text-slate-500">No trusted devices.</p>}
                                {trustedDevices.map((device) => (
                                    <div key={device.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 text-xs">
                                        <div><p className="font-semibold text-slate-800">{device.name}</p><p className="text-slate-500">Expires {new Date(device.expires_at).toLocaleDateString()}</p></div>
                                        <button type="button" className="font-semibold text-rose-700" onClick={async () => { await api.delete(`/api/trusted-devices/${device.id}`); loadTrustedDevices(); }}>Revoke</button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-xs font-semibold text-slate-500">{t.confirmedAt}</p>
                            <p className="mt-1 text-sm font-bold text-slate-800">
                                {status?.two_factor_confirmed_at
                                    ? new Date(status.two_factor_confirmed_at).toLocaleString()
                                    : '—'}
                            </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-xs font-semibold text-slate-500">{t.remainingCodes}</p>
                            <p className="mt-1 text-sm font-bold text-slate-800">
                                {status?.remaining_recovery_codes ?? 0} / 8
                            </p>
                        </div>
                    </div>

                    {newRecoveryCodes && (
                        <RecoveryCodesCard
                            codes={newRecoveryCodes}
                            onDone={() => setNewRecoveryCodes(null)}
                        />
                    )}

                    {/* Regenerate Recovery Codes */}
                    <form
                        onSubmit={handleRegenerateCodes}
                        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
                    >
                        <div className="flex items-start gap-3">
                            <KeyRound className="mt-0.5 size-5 shrink-0 text-teal-700" />
                            <div>
                                <h4 className="text-sm font-bold text-slate-800">{t.regenerateTitle}</h4>
                                <p className="mt-1 text-xs leading-5 text-slate-500">{t.regenerateDesc}</p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-end gap-3">
                            <div className="min-w-56 flex-1">
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    {t.currentPasswordLabel}
                                </label>
                                <input
                                    type="password"
                                    value={regenPassword}
                                    onChange={(e) => {
                                        setRegenPassword(e.target.value);
                                        setRegenError('');
                                    }}
                                    placeholder={t.currentPasswordPlaceholder}
                                    required
                                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={regenerating || !regenPassword}
                                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                <RefreshCw className="size-4" />
                                <span>{regenerating ? t.regenerating : t.regenerateButton}</span>
                            </button>
                        </div>
                        {regenError && (
                            <p className="text-xs font-medium text-rose-600">{regenError}</p>
                        )}
                    </form>

                    {/* Disable 2FA */}
                    {required ? (
                        <div className="flex items-center gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs font-medium text-indigo-900">
                            <Lock className="size-4 shrink-0 text-indigo-700" />
                            <span>{t.mandatoryNotice}</span>
                        </div>
                    ) : (
                        <form
                            onSubmit={handleDisable}
                            className="space-y-4 rounded-2xl border border-rose-200 bg-rose-50/40 p-5"
                        >
                            <div className="flex items-start gap-3">
                                <ShieldOff className="mt-0.5 size-5 shrink-0 text-rose-600" />
                                <div>
                                    <h4 className="text-sm font-bold text-slate-800">{t.disableTitle}</h4>
                                    <p className="mt-1 text-xs leading-5 text-slate-600">{t.disableDesc}</p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-end gap-3">
                                <div className="min-w-56 flex-1">
                                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                                        {t.currentPasswordLabel}
                                    </label>
                                    <input
                                        type="password"
                                        value={disablePassword}
                                        onChange={(e) => {
                                            setDisablePassword(e.target.value);
                                            setDisableError('');
                                        }}
                                        placeholder={t.currentPasswordPlaceholder}
                                        required
                                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-600/15"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={disabling || !disablePassword}
                                    className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    <ShieldOff className="size-4" />
                                    <span>{disabling ? t.disabling : t.disableButton}</span>
                                </button>
                            </div>
                            {disableError && (
                                <p className="text-xs font-medium text-rose-600">{disableError}</p>
                            )}
                        </form>
                    )}
                </div>
            )}
        </div>
    );
}
