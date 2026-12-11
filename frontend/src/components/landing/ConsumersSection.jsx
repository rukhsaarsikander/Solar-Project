export default function ConsumersSection({ content, language }) {
    const data = content.data;

    return (
        <section id="eligibility" className="bg-[#F4F3FE] py-14 sm:py-16 lg:py-20">
            <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
                <div className="mx-auto max-w-[820px] text-center" dir={language === 'ur' ? 'rtl' : 'ltr'}>
                    <h2 className="text-[26px] font-bold tracking-tight text-[#222934] sm:text-[34px]">
                        {content.heading}
                    </h2>
                    <p className="mt-3 text-[14px] leading-[1.65] text-[#5E6773] sm:text-[15px]">
                        {content.content}
                    </p>
                </div>

                <div className="mt-12 grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-10">
                    {/* Left Column: Eligibility Criteria */}
                    <div className="lg:col-span-6 lg:pt-8" dir={language === 'ur' ? 'rtl' : 'ltr'}>
                        <div className="flex items-center gap-3">
                            <span aria-hidden="true" className="text-[#16A34A]">
                                <svg viewBox="0 0 24 24" fill="none" className="h-7 w-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="12" cy="12" r="9.5" />
                                    <path d="m8.5 12.5 2.5 2.5 5-5.5" />
                                </svg>
                            </span>
                            <h3 className="text-[18px] font-bold text-[#222934]">
                                {data.eligibility_heading}
                            </h3>
                        </div>

                        <p className="mt-4 text-[14px] leading-relaxed text-[#5E6773] sm:text-[15px]">
                            {data.eligibility_intro}
                        </p>

                        <ul className="mt-3 list-disc space-y-1.5 ps-6 text-[14px] text-[#5E6773] sm:text-[15px]">
                            {data.eligibility_categories.map((category) => (
                                <li key={category}>{category}</li>
                            ))}
                        </ul>

                        <p className="mt-3 text-[14px] leading-relaxed text-[#5E6773] sm:text-[15px]">
                            {data.eligibility_note}
                        </p>

                        <p className="mt-4 text-[14px] font-medium text-[#222934] sm:text-[15px]">
                            {data.load_notice}
                        </p>
                    </div>

                    {/* Right Column: Photos, Helpline Card & Exclusions */}
                    <div className="space-y-8 lg:col-span-6">
                        <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2">
                            <div className="flex flex-col gap-4">
                                <img
                                    src={data.image_wide}
                                    alt={language === 'ur' ? 'غروب آفتاب کے وقت سولر پینل' : 'Solar panels under sunset sky'}
                                    className="min-h-[210px] w-full flex-1 rounded-[14px] object-cover"
                                />

                                <div className="flex items-center gap-4 rounded-[16px] bg-white px-5 py-4 shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
                                    <span aria-hidden="true" className="shrink-0 text-[#16A34A]">
                                        <svg viewBox="0 0 48 48" fill="none" className="h-11 w-11" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M10 25v-2a14 14 0 0 1 28 0v2" />
                                            <rect x="7" y="24" width="6" height="12" rx="3" />
                                            <rect x="35" y="24" width="6" height="12" rx="3" />
                                            <path d="M38 36v2a6 6 0 0 1-6 6h-6" />
                                            <rect x="17" y="16" width="14" height="11" rx="2" />
                                            <path d="M21 27l-2 3 4-3" />
                                            <circle cx="21" cy="21.5" r="0.8" fill="currentColor" />
                                            <circle cx="24" cy="21.5" r="0.8" fill="currentColor" />
                                            <circle cx="27" cy="21.5" r="0.8" fill="currentColor" />
                                        </svg>
                                    </span>
                                    <div>
                                        <p className="text-[13px] font-medium text-[#334155]">
                                            {data.helpline_label}
                                        </p>
                                        <a
                                            href={`tel:${data.helpline.replace(/[^\d+]/g, '')}`}
                                            className="mt-0.5 block text-[20px] font-bold tracking-tight text-[#1E293B] no-underline hover:text-[#5046E5]"
                                        >
                                            {data.helpline}
                                        </a>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <img
                                    src={data.image_tall}
                                    alt={language === 'ur' ? 'چھت پر نصب سولر پینل' : 'Rooftop solar panels array'}
                                    className="h-full min-h-[300px] w-full rounded-[14px] object-cover"
                                />
                            </div>
                        </div>

                        <div dir={language === 'ur' ? 'rtl' : 'ltr'}>
                            <div className="flex items-center gap-3">
                                <span aria-hidden="true" className="text-[#EE0000]">
                                    <svg viewBox="0 0 24 24" fill="none" className="h-7 w-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <circle cx="12" cy="12" r="9.5" />
                                        <line x1="6.2" y1="6.2" x2="17.8" y2="17.8" />
                                    </svg>
                                </span>
                                <h3 className="text-[18px] font-bold text-[#222934]">
                                    {data.exclusions_heading}
                                </h3>
                            </div>

                            <ul className="mt-3 list-disc space-y-1.5 ps-6 text-[14px] text-[#5E6773] sm:text-[15px]">
                                {data.exclusions.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
