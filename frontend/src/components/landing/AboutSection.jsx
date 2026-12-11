export default function AboutSection({ content, language }) {
    const { benefits_heading, benefits } = content.data;

    return (
        <section id="about" className="bg-white py-12 sm:py-16 lg:py-20">
            <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
                    <div className="lg:col-span-5">
                        <img
                            src={content.image}
                            alt={content.heading}
                            className="aspect-[16/10] w-full rounded-[14px] object-cover"
                        />
                    </div>

                    <div className="lg:col-span-7" dir={language === 'ur' ? 'rtl' : 'ltr'}>
                        <h2 className="text-[28px] font-bold tracking-tight text-[#222934] sm:text-[34px]">
                            {content.heading}
                        </h2>
                        <p className="mt-4 text-[14px] leading-[1.7] text-[#5E6773] sm:text-[15px]">
                            {content.content}
                        </p>

                        <h3 className="mt-6 text-[18px] font-bold text-[#222934] sm:text-[20px]">
                            {benefits_heading}
                        </h3>
                        <ul className="mt-4 space-y-3">
                            {benefits.map((benefit) => (
                                <li
                                    key={benefit}
                                    className="flex items-center gap-3 text-[14px] text-[#5E6773] sm:text-[15px]"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-white"
                                    >
                                        <svg viewBox="0 0 16 16" fill="none" className="h-3 w-3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M3.5 8.5 6.5 11.5 12.5 5" />
                                        </svg>
                                    </span>
                                    <span>{benefit}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
        </section>
    );
}
