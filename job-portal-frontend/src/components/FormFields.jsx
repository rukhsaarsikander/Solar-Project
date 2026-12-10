export function Field({
    label,
    name,
    value,
    onChange,
    errors = {},
    type = 'text',
    required = false,
    autoComplete,
    placeholder,
    disabled = false,
}) {
    const errorId = `${name}-error`;
    const isPhoneField = name === 'phone';

    const handleChange = (event) => {
        if (!isPhoneField) {
            onChange(event);
            return;
        }

        onChange({
            target: {
                name,
                value: event.target.value.replace(/[^0-9]/g, '').slice(0, 11),
                type: event.target.type,
                checked: event.target.checked,
            },
        });
    };

    return (
        <div className="min-w-0">
            <label className="mb-2 block text-xs font-semibold text-slate-700" htmlFor={name}>
                {label}
                {required && <span className="text-rose-500"> *</span>}
            </label>
            <input
                className="block min-h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 aria-[invalid=true]:border-rose-400"
                id={name}
                type={type}
                name={name}
                value={value ?? ''}
                onChange={handleChange}
                required={required}
                autoComplete={autoComplete}
                placeholder={placeholder}
                disabled={disabled}
                inputMode={isPhoneField ? 'numeric' : undefined}
                maxLength={isPhoneField ? 11 : undefined}
                pattern={isPhoneField ? '[0-9]{1,11}' : undefined}
                aria-invalid={Boolean(errors[name]?.length)}
                aria-describedby={errors[name]?.length ? errorId : undefined}
            />
            {errors[name]?.length > 0 && (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs leading-5 text-rose-700" id={errorId}>
                    {errors[name].map((error, index) => (
                        <li key={index}>{error}</li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export function SelectField({
    label,
    name,
    value,
    onChange,
    errors = {},
    options = [],
    optionLabel = 'name',
    required = false,
    disabled = false,
}) {
    const errorId = `${name}-error`;

    return (
        <div className="min-w-0">
            <label className="mb-2 block text-xs font-semibold text-slate-700" htmlFor={name}>
                {label}
                {required && <span className="text-rose-500"> *</span>}
            </label>
            <select
                className="block min-h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition hover:border-slate-300 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 aria-[invalid=true]:border-rose-400"
                id={name}
                name={name}
                value={value ?? ''}
                onChange={onChange}
                required={required}
                disabled={disabled}
                aria-invalid={Boolean(errors[name]?.length)}
                aria-describedby={errors[name]?.length ? errorId : undefined}
            >
                <option value="">Select {label}</option>
                {options.map((option) => (
                    <option key={option.id} value={option.id}>
                        {option[optionLabel]}
                    </option>
                ))}
            </select>
            {errors[name]?.length > 0 && (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs leading-5 text-rose-700" id={errorId}>
                    {errors[name].map((error, index) => (
                        <li key={index}>{error}</li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export function TextareaField({
    label,
    name,
    value,
    onChange,
    errors = {},
    rows = 3,
    autoComplete,
    placeholder,
    disabled = false,
}) {
    const errorId = `${name}-error`;

    return (
        <div className="min-w-0">
            <label className="mb-2 block text-xs font-semibold text-slate-700" htmlFor={name}>
                {label}
            </label>
            <textarea
                className="block min-h-24 w-full min-w-0 resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 aria-[invalid=true]:border-rose-400"
                id={name}
                name={name}
                value={value ?? ''}
                onChange={onChange}
                rows={rows}
                autoComplete={autoComplete}
                placeholder={placeholder}
                disabled={disabled}
                aria-invalid={Boolean(errors[name]?.length)}
                aria-describedby={errors[name]?.length ? errorId : undefined}
            />
            {errors[name]?.length > 0 && (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs leading-5 text-rose-700" id={errorId}>
                    {errors[name].map((error, index) => (
                        <li key={index}>{error}</li>
                    ))}
                </ul>
            )}
        </div>
    );
}
