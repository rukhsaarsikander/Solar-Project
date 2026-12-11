import { translateAuthMessage } from '../content/authTranslations';

function ErrorList({ errors, name, language }) {
    const messages = Array.isArray(errors[name]) ? errors[name] : [];
    if (messages.length === 0) return null;

    return (
        <ul className="mt-1.5 list-disc space-y-0.5 ps-4 text-xs leading-5 text-rose-700" id={`${name}-error`}>
            {messages.map((error, index) => (
                <li key={index}>{translateAuthMessage(error, language, name, true)}</li>
            ))}
        </ul>
    );
}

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
    minLength,
    language = 'en',
    variant = 'default',
}) {
    const errorId = `${name}-error`;
    const isPhoneField = name === 'phone';
    const focusStyle = variant === 'solar'
        ? 'focus:border-[#5046E5] focus:ring-[#5046E5]/10'
        : 'focus:border-teal-700 focus:ring-teal-700/10';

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
                className={`block min-h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:ring-4 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 aria-[invalid=true]:border-rose-400 ${focusStyle}`}
                id={name}
                type={type}
                name={name}
                value={value ?? ''}
                onChange={handleChange}
                required={required}
                autoComplete={autoComplete}
                placeholder={placeholder}
                disabled={disabled}
                minLength={minLength}
                inputMode={isPhoneField ? 'numeric' : undefined}
                maxLength={isPhoneField ? 11 : undefined}
                pattern={isPhoneField ? '[0-9]{1,11}' : undefined}
                dir={['email', 'phone', 'password', 'password_confirmation', 'token'].includes(name) ? 'ltr' : undefined}
                aria-invalid={Boolean(errors[name]?.length)}
                aria-describedby={errors[name]?.length ? errorId : undefined}
            />
            <ErrorList errors={errors} name={name} language={language} />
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
    placeholder,
    language = 'en',
    variant = 'default',
}) {
    const errorId = `${name}-error`;
    const focusStyle = variant === 'solar'
        ? 'focus:border-[#5046E5] focus:ring-[#5046E5]/10'
        : 'focus:border-teal-700 focus:ring-teal-700/10';

    return (
        <div className="min-w-0">
            <label className="mb-2 block text-xs font-semibold text-slate-700" htmlFor={name}>
                {label}
                {required && <span className="text-rose-500"> *</span>}
            </label>
            <select
                className={`block min-h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition hover:border-slate-300 focus:ring-4 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 aria-[invalid=true]:border-rose-400 ${focusStyle}`}
                id={name}
                name={name}
                value={value ?? ''}
                onChange={onChange}
                required={required}
                disabled={disabled}
                dir={language === 'ur' ? 'rtl' : 'ltr'}
                aria-invalid={Boolean(errors[name]?.length)}
                aria-describedby={errors[name]?.length ? errorId : undefined}
            >
                <option value="">{placeholder || (language === 'ur' ? `${label} منتخب کریں` : `Select ${label}`)}</option>
                {options.map((option) => (
                    <option key={option.id} value={option.id}>
                        {typeof optionLabel === 'function'
                            ? optionLabel(option)
                            : option[optionLabel]}
                    </option>
                ))}
            </select>
            <ErrorList errors={errors} name={name} language={language} />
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
    language = 'en',
    variant = 'default',
}) {
    const errorId = `${name}-error`;
    const focusStyle = variant === 'solar'
        ? 'focus:border-[#5046E5] focus:ring-[#5046E5]/10'
        : 'focus:border-teal-700 focus:ring-teal-700/10';

    return (
        <div className="min-w-0">
            <label className="mb-2 block text-xs font-semibold text-slate-700" htmlFor={name}>
                {label}
            </label>
            <textarea
                className={`block min-h-24 w-full min-w-0 resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:ring-4 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 aria-[invalid=true]:border-rose-400 ${focusStyle}`}
                id={name}
                name={name}
                value={value ?? ''}
                onChange={onChange}
                rows={rows}
                autoComplete={autoComplete}
                placeholder={placeholder}
                disabled={disabled}
                dir={language === 'ur' ? 'rtl' : 'ltr'}
                aria-invalid={Boolean(errors[name]?.length)}
                aria-describedby={errors[name]?.length ? errorId : undefined}
            />
            <ErrorList errors={errors} name={name} language={language} />
        </div>
    );
}
