import { Mail } from 'lucide-react';
import solarRooftopWide from '../../assets/solar/solar-rooftop-wide.png';
import { localizedSettingValue } from '../../content/solarCmsFallback';

export default function SolarFooter({ settings, language }) {
    const localized = (key) => localizedSettingValue(settings, key, language);
    const contactAddress = settings[`contact_address_${language}`];

    return (
        <footer dir={language === 'ur' ? 'rtl' : 'ltr'} className="relative overflow-hidden bg-[#554AE2] text-white">
            {/* Subtle solar panel background texture */}
            <img
                src={solarRooftopWide}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15 mix-blend-luminosity"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[#554AE2]/75"
            />

            <div className="relative mx-auto flex max-w-[1160px] flex-col justify-between gap-8 px-4 py-10 sm:px-6 md:flex-row md:items-center lg:px-8 lg:py-12">
                <div className="max-w-[540px]">
                    <div className="flex items-center gap-3.5">
                        <img
                            src={settings.logo_white_url || settings.logo_url}
                            alt={localized('government_label')}
                            className="h-11 w-auto shrink-0 object-contain"
                        />
                        <div>
                            <p className="text-[15px] font-semibold leading-tight sm:text-[16px]">
                                {localized('site_name')}
                            </p>
                            <p className="mt-0.5 text-[13px] text-white/90">
                                {localized('government_label')}
                            </p>
                        </div>
                    </div>

                    <p className="mt-4 text-[13px] leading-relaxed text-white/90 sm:text-[14px]">
                        {localized('footer_description')}
                    </p>
                </div>

                <div className="md:text-end">
                    <p className="text-[16px] font-semibold">{localized('contact_label')}</p>
                    {settings.contact_email && (
                        <a href={`mailto:${settings.contact_email}`} className="mt-2 inline-flex items-center gap-2 text-[14px] text-white/95 no-underline transition hover:text-white hover:underline">
                            <Mail className="h-4 w-4 shrink-0 fill-white text-[#554AE2]" />
                            <span className="break-all sm:break-normal">{settings.contact_email}</span>
                        </a>
                    )}
                    {settings.contact_phone && (
                        <a href={`tel:${settings.contact_phone}`} className="mt-1 block text-[14px] text-white/95 no-underline hover:text-white hover:underline">
                            {settings.contact_phone}
                        </a>
                    )}
                    {contactAddress && (
                        <p className="mt-1 text-[13px] text-white/90">{contactAddress}</p>
                    )}
                </div>
            </div>
        </footer>
    );
}
