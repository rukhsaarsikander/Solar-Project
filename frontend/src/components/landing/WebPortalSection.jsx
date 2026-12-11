const STAGE_VISUALS = [
    {
        step: '01',
        badgeColor: '#4E44CE',
        foldColor: '#352D9E',
        icon: (
            <svg viewBox="0 0 64 64" fill="none" className="mx-auto h-14 w-14 text-slate-500" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="8" y="14" width="48" height="32" rx="2.5" />
                <line x1="22" y1="54" x2="42" y2="54" />
                <line x1="32" y1="46" x2="32" y2="54" />
                <circle cx="29" cy="28" r="12" />
                <ellipse cx="29" cy="28" rx="5.5" ry="12" />
                <line x1="17" y1="28" x2="41" y2="28" />
                <path d="M19.5 21.5h19M19.5 34.5h19" />
                <path d="M46 23h4M46 28h4M46 33h4" />
            </svg>
        ),
    },
    {
        step: '02',
        badgeColor: '#4271C3',
        foldColor: '#2D5294',
        icon: (
            <svg viewBox="0 0 64 64" fill="none" className="mx-auto h-14 w-14 text-slate-500" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 10h28v44H14a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2Z" />
                <circle cx="27" cy="22" r="6" />
                <path d="M24 21.5a3 3 0 0 1 6 0v1a3 3 0 0 1-6 0v-1Z" />
                <path d="M22.5 26.5c1.2-1.2 2.8-1.5 4.5-1.5s3.3.3 4.5 1.5" />
                <line x1="17" y1="34" x2="21" y2="34" />
                <line x1="25" y1="34" x2="36" y2="34" />
                <line x1="17" y1="40" x2="21" y2="40" />
                <line x1="25" y1="40" x2="34" y2="40" />
                <line x1="17" y1="46" x2="21" y2="46" />
                <line x1="25" y1="46" x2="32" y2="46" />
                <path d="M36 45l14-14 4 4-14 14-5.5 1.5L36 45Z" fill="#ffffff" />
            </svg>
        ),
    },
    {
        step: '03',
        badgeColor: '#3697CA',
        foldColor: '#256F96',
        icon: (
            <svg viewBox="0 0 64 64" fill="none" className="mx-auto h-14 w-14 text-slate-500" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <line x1="10" y1="54" x2="54" y2="54" />
                <rect x="14" y="38" width="9" height="16" />
                <rect x="27" y="32" width="9" height="22" />
                <rect x="40" y="25" width="9" height="29" />
                <circle cx="18.5" cy="27" r="2.8" />
                <path d="M14.5 35c0-2.2 1.8-3.5 4-3.5s4 1.3 4 3.5" />
                <circle cx="31.5" cy="21" r="2.8" />
                <path d="M27.5 29c0-2.2 1.8-3.5 4-3.5s4 1.3 4 3.5" />
                <circle cx="44.5" cy="14" r="2.8" />
                <path d="M40.5 22c0-2.2 1.8-3.5 4-3.5s4 1.3 4 3.5" />
            </svg>
        ),
    },
    {
        step: '04',
        badgeColor: '#34C4B8',
        foldColor: '#23948B',
        icon: (
            <svg viewBox="0 0 64 64" fill="none" className="mx-auto h-14 w-14 text-slate-500" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 32h32l4 10H12l4-10Z" />
                <rect x="14" y="42" width="36" height="12" />
                <line x1="22" y1="37" x2="42" y2="37" />
                <path d="M26 37V22h12v15" fill="#ffffff" />
                <path d="M29 29l2.5 2.5 4.5-5" />
                <path d="M35 10v10l4 3v-8l7-2V8l-11 2Z" />
            </svg>
        ),
    },
    {
        step: '05',
        badgeColor: '#35C484',
        foldColor: '#249461',
        icon: (
            <svg viewBox="0 0 64 64" fill="none" className="mx-auto h-14 w-14 text-slate-500" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 14h36l4 10H10l4-10Z" />
                <path d="M10 24c0 2.5 2 4 4.4 4s4.4-1.5 4.4-4c0 2.5 2 4 4.4 4s4.4-1.5 4.4-4c0 2.5 2 4 4.4 4s4.4-1.5 4.4-4c0 2.5 2 4 4.4 4s4.4-1.5 4.4-4c0 2.5 2 4 4.4 4s4.4-1.5 4.4-4" />
                <line x1="14" y1="28" x2="14" y2="52" />
                <line x1="50" y1="28" x2="50" y2="52" />
                <line x1="10" y1="52" x2="54" y2="52" />
                <circle cx="32" cy="36" r="4.5" />
                <path d="M23 52v-3c0-3.5 4-6 9-6s9 2.5 9 6v3" />
                <path d="M19 42h6M39 42h6" />
            </svg>
        ),
    },
    {
        step: '06',
        badgeColor: '#88C53E',
        foldColor: '#639428',
        icon: (
            <svg viewBox="0 0 64 64" fill="none" className="mx-auto h-14 w-14 text-slate-500" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 28h30l6 20H10l6-20Z" />
                <line x1="14" y1="34.5" x2="48" y2="34.5" />
                <line x1="12" y1="41" x2="50" y2="41" />
                <line x1="23.5" y1="28" x2="20.5" y2="48" />
                <line x1="31" y1="28" x2="31" y2="48" />
                <line x1="38.5" y1="28" x2="41.5" y2="48" />
                <line x1="31" y1="48" x2="31" y2="55" />
                <line x1="23" y1="55" x2="39" y2="55" />
                <circle cx="44" cy="17" r="4.5" />
                <line x1="44" y1="9" x2="44" y2="10.5" />
                <line x1="44" y1="23.5" x2="44" y2="25" />
                <line x1="36" y1="17" x2="37.5" y2="17" />
                <line x1="50.5" y1="17" x2="52" y2="17" />
                <line x1="38.3" y1="11.3" x2="39.4" y2="12.4" />
                <line x1="48.6" y1="21.6" x2="49.7" y2="22.7" />
                <line x1="49.7" y1="11.3" x2="48.6" y2="12.4" />
                <line x1="39.4" y1="21.6" x2="38.3" y2="22.7" />
            </svg>
        ),
    },
];

export default function WebPortalSection({ content, language }) {
    return (
        <section id="web-portal" className="bg-white py-14 sm:py-16 lg:py-20">
            <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
                <div className="text-center" dir={language === 'ur' ? 'rtl' : 'ltr'}>
                    <h2 className="text-[28px] font-bold tracking-tight text-[#222934] sm:text-[34px]">
                        {content.heading}
                    </h2>
                    <p className="mt-2 text-[14px] text-[#5E6773] sm:text-[15px]">
                        {content.content}
                    </p>
                </div>

                <div className="mt-16 grid grid-cols-1 gap-x-10 gap-y-16 pl-4 md:grid-cols-2 lg:grid-cols-3">
                    {STAGE_VISUALS.map((stage, index) => (
                        <div key={stage.step} className="relative">
                            {/* Subtle slanted lavender ribbon accent behind the top edge */}
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute -top-9 right-0 left-[32%] h-9 bg-[#EEECF9]"
                                style={{ clipPath: 'polygon(0 0, 100% 100%, 0 100%)' }}
                            />

                            {/* Main white stage card */}
                            <div className="relative flex min-h-[195px] flex-col items-center justify-center bg-white px-8 py-9 text-center shadow-[0_8px_28px_rgba(15,23,42,0.08)]">
                                {/* Left colored chevron step ribbon */}
                                <div className="absolute top-1/2 -left-[16px] -translate-y-1/2 select-none">
                                    {/* Folded bottom triangle */}
                                    <div
                                        aria-hidden="true"
                                        className="absolute -bottom-[10px] left-0 h-[10px] w-[16px]"
                                        style={{
                                            backgroundColor: stage.foldColor,
                                            clipPath: 'polygon(0 0, 100% 0, 100% 100%)',
                                        }}
                                    />
                                    <div
                                        className="flex h-[74px] w-[62px] items-center justify-center pr-2 text-[22px] font-bold text-white shadow-sm"
                                        style={{
                                            backgroundColor: stage.badgeColor,
                                            clipPath: 'polygon(0 0, 74% 0, 100% 50%, 74% 100%, 0 100%)',
                                        }}
                                    >
                                        {stage.step}
                                    </div>
                                </div>

                                <div className="pl-6">
                                    <div className="mb-4">{stage.icon}</div>
                                    <h3 className="mx-auto max-w-[215px] text-[15px] font-bold leading-snug text-[#222934]">
                                        {content.data.stages[index]}
                                    </h3>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
