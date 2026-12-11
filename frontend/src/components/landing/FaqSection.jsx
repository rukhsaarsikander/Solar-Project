import { useState } from 'react';

import { fallbackFaqs, localizedCmsValue } from '../../content/solarCmsFallback';

export default function FaqSection({ content, faqs = fallbackFaqs, language }) {
    const items = faqs.map((faq, index) => ({
        id: faq.id || index,
        question: localizedCmsValue(
            faq,
            'question',
            language,
            language === 'ur' ? 'سوال کا اردو ترجمہ دستیاب نہیں۔' : 'Question unavailable.',
        ),
        answer: localizedCmsValue(
            faq,
            'answer',
            language,
            language === 'ur' ? 'جواب کا اردو ترجمہ دستیاب نہیں۔' : 'Answer unavailable.',
        ),
    }));
    const [openIds, setOpenIds] = useState(null);
    const visibleOpenIds = openIds ?? new Set(items[0] ? [items[0].id] : []);

    const allOpen = visibleOpenIds.size === items.length;

    const toggleItem = (id) => {
        const next = new Set(visibleOpenIds);
        if (next.has(id)) {
            next.delete(id);
        } else {
            next.add(id);
        }
        setOpenIds(next);
    };

    const handleSeeAll = () => {
        if (allOpen) {
            setOpenIds(new Set());
        } else {
            setOpenIds(new Set(items.map((item) => item.id)));
        }
    };

    return (
        <section id="faq" className="bg-white pt-4 pb-16 sm:pb-20">
            <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
                <div className="relative mb-8 flex flex-col items-center justify-center gap-4 sm:flex-row" dir={language === 'ur' ? 'rtl' : 'ltr'}>
                    <h2 className="text-center text-[28px] font-bold tracking-tight text-[#222934] sm:text-[34px]">
                        {content.heading}
                    </h2>
                    <button
                        type="button"
                        onClick={handleSeeAll}
                        className="cursor-pointer rounded-full bg-[#5046E5] px-6 py-2 text-[13px] font-medium text-white shadow-sm transition hover:bg-[#4338CA] sm:absolute sm:end-0"
                    >
                        {language === 'ur'
                            ? (allOpen ? 'سب بند کریں' : 'سب دیکھیں')
                            : (allOpen ? 'Collapse All' : 'See All')}
                    </button>
                </div>

                <div className="rounded-[14px] border border-slate-100 bg-white px-6 py-2 shadow-[0_6px_28px_rgba(15,23,42,0.08)] sm:px-10">
                    {items.map((item) => {
                        const isOpen = visibleOpenIds.has(item.id);
                        return (
                            <div
                                key={item.id}
                                dir={language === 'ur' ? 'rtl' : 'ltr'}
                                className="border-b border-slate-200/80 py-5 last:border-b-0"
                            >
                                <button
                                    type="button"
                                    onClick={() => toggleItem(item.id)}
                                    aria-expanded={isOpen}
                                    className="flex w-full cursor-pointer items-center justify-between gap-4 text-start"
                                >
                                    <span className="text-[15px] font-semibold text-[#222934] sm:text-[16px]">
                                        {item.question}
                                    </span>
                                    <span
                                        aria-hidden="true"
                                        className="flex h-6 w-6 shrink-0 items-center justify-center text-[#16A34A]"
                                    >
                                        {isOpen ? (
                                            <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8">
                                                <line x1="3" y1="10" x2="17" y2="10" />
                                            </svg>
                                        ) : (
                                            <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8">
                                                <line x1="3" y1="10" x2="17" y2="10" />
                                                <line x1="10" y1="3" x2="10" y2="17" />
                                            </svg>
                                        )}
                                    </span>
                                </button>
                                {isOpen && (
                                    <p className="mt-3 pe-8 text-[14px] leading-relaxed text-[#5E6773]">
                                        {item.answer}
                                    </p>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
