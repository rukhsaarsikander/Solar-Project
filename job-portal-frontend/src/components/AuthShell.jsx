import { Link } from 'react-router-dom';

export default function AuthShell({
    eyebrow = 'BUILD YOUR FUTURE',
    heading,
    description,
    highlights = [],
    topAction,
    children,
}) {
    return (
        <main className="min-h-screen bg-gradient-to-br from-teal-50 via-slate-50 to-white text-slate-800">
            <header className="mx-auto flex min-h-20 max-w-7xl items-center justify-between border-b border-slate-200/80 px-5 sm:px-8 lg:px-10">
                <Link
                    className="inline-flex items-center gap-3 text-lg font-bold tracking-tight text-slate-800 no-underline"
                    to="/login"
                    aria-label="Job Portal home"
                >
                    <span
                        className="grid size-9 place-items-center rounded-xl bg-teal-700 text-lg font-bold text-white"
                        aria-hidden="true"
                    >
                        J
                    </span>
                    <span>Job Portal</span>
                </Link>
                <div className="flex items-center gap-4">
                    <p className="m-0 hidden text-sm text-slate-500 sm:block">
                        Your next opportunity starts here
                    </p>
                    {topAction}
                </div>
            </header>

            <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-8 px-4 py-8 sm:px-8 sm:py-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16 lg:px-10 lg:py-14">
                <aside className="px-1 py-2 lg:py-10">
                    <span className="text-[11px] font-bold tracking-[0.17em] text-teal-700">
                        {eyebrow}
                    </span>
                    <h1 className="mb-4 mt-4 max-w-xl text-4xl font-bold leading-[1.08] tracking-tight text-slate-800 sm:text-5xl">
                        {heading}
                    </h1>
                    <p className="max-w-md text-sm leading-7 text-slate-600 sm:text-base">
                        {description}
                    </p>

                    {highlights.length > 0 && (
                        <div className="mt-8 grid gap-5 sm:mt-10">
                            {highlights.map((item, idx) => (
                                <div key={idx} className="flex items-start gap-4">
                                    <span
                                        className="grid size-10 shrink-0 place-items-center rounded-xl border border-teal-100 bg-teal-50 text-xs font-bold text-teal-700"
                                        aria-hidden="true"
                                    >
                                        {String(idx + 1).padStart(2, '0')}
                                    </span>
                                    <div className="grid gap-1 pt-0.5">
                                        <strong className="text-sm font-semibold text-slate-700">
                                            {item.title}
                                        </strong>
                                        <span className="text-sm leading-6 text-slate-500">
                                            {item.subtitle}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <div
                        className="mt-10 h-px max-w-xs bg-gradient-to-r from-teal-200 to-transparent"
                        aria-hidden="true"
                    />
                </aside>

                <section className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xl shadow-slate-900/5 sm:p-8 lg:p-10">
                    {children}
                </section>
            </div>
        </main>
    );
}
