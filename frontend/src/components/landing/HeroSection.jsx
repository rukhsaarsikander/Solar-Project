export default function HeroSection({ content, language, registrationOpen }) {
    const data = content.data;
    const registrationNotice = language === 'ur'
        ? (registrationOpen ? 'رجسٹریشن اب کھلی ہے۔' : 'رجسٹریشن اب بند ہے۔')
        : (registrationOpen ? 'Registrations are now open.' : 'Registrations are now closed.');

    return (
        <section className="relative overflow-x-clip bg-white">
            {/* Lavender backdrop stopping just above the bottom edge of the hero portrait on desktop */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-full bg-[#F4F3FE] md:h-[calc(100%-46px)]"
            />

            {/* Subtle double concentric ring watermark on the right white edge */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -bottom-24 hidden h-64 w-64 rounded-full border-[6px] border-[#ECEBFC] md:block"
            >
                <div className="m-5 h-[calc(100%-40px)] w-[calc(100%-40px)] rounded-full border-[5px] border-[#ECEBFC]" />
            </div>

            <div className="relative mx-auto max-w-[1160px] px-4 pt-10 pb-8 sm:px-6 md:pt-14 md:pb-2 lg:px-8">
                <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-12 md:gap-8">
                    <div className="md:col-span-7 md:pb-12" dir={language === 'ur' ? 'rtl' : 'ltr'}>
                        <span className="inline-block rounded-full bg-[#E8E6FF] px-4 py-1 text-[13px] font-medium text-[#5046E5]">
                            {data.eyebrow}
                        </span>

                        <h1 className="mt-5 text-[28px] font-bold leading-[1.15] tracking-tight text-[#222934] sm:text-[42px] lg:text-[46px]">
                            {content.heading}
                        </h1>

                        <p className="mt-4 max-w-[565px] text-[15px] leading-[1.65] text-[#5E6773]">
                            {content.content}
                        </p>

                        {typeof registrationOpen === 'boolean' && (
                            <p className={`mt-10 text-[20px] font-normal leading-snug sm:mt-14 sm:text-[24px] lg:text-[25px] ${registrationOpen ? 'text-green-700' : 'text-red-700'}`}>
                                {registrationNotice}
                            </p>
                        )}
                    </div>

                    <div className="relative z-10 flex justify-center md:col-span-5 md:justify-end">
                        <img
                            src={content.image}
                            alt={language === 'ur'
                                ? 'وزیر اعلیٰ پنجاب سولر پینل کے ساتھ'
                                : 'Chief Minister Punjab with solar panels'}
                            className="aspect-[3/4] w-[260px] rounded-[18px] object-cover sm:w-[290px] lg:w-[305px]"
                        />
                    </div>
                </div>
            </div>
        </section>
    );
}
