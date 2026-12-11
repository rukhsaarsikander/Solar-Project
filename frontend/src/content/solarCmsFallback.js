import heroImage from '../assets/solar/hero-cm-solar.png';
import logo from '../assets/solar/punjab-logo.png';
import whiteLogo from '../assets/solar/punjab-logo-white.png';
import rooftopTall from '../assets/solar/solar-rooftop-tall.png';
import rooftopWide from '../assets/solar/solar-rooftop-wide.png';
import sunset from '../assets/solar/solar-sunset.png';

export const fallbackSettings = {
    site_name_en: 'Chief Minister Punjab Free Solar Panel Scheme',
    site_name_ur: 'وزیر اعلیٰ پنجاب مفت سولر پینل سکیم',
    government_label_en: 'Government of Punjab',
    government_label_ur: 'حکومت پنجاب',
    nav_user_guide_en: 'User Guide',
    nav_user_guide_ur: 'رہنمائی',
    nav_application_result_en: 'Application Result',
    nav_application_result_ur: 'درخواست کا نتیجہ',
    nav_login_en: 'Login',
    nav_login_ur: 'لاگ ان',
    contact_label_en: 'For Inquiries:',
    contact_label_ur: 'رابطے کے لیے:',
    contact_email: 'support@cmsolarscheme.punjab.gov.pk',
    contact_phone: '042-99030204',
    footer_description_en: 'Join the initiative to make Pakistan greener and more sustainable with solar energy. Save on your electricity bills and contribute to a cleaner environment.',
    footer_description_ur: 'شمسی توانائی کے ذریعے پاکستان کو سرسبز اور پائیدار بنانے کے اقدام میں شامل ہوں۔',
    logo_url: logo,
    logo_white_url: whiteLogo,
};

export const fallbackSections = {
    hero: {
        heading: 'Chief Minister Punjab Free Solar Panel Scheme',
        content: 'Join the initiative to make Pakistan greener and more sustainable with solar energy. Save on your electricity bills and contribute to a cleaner environment.',
        image: heroImage,
        data: { eyebrow: 'Welcome To', registration_notice: 'Registrations for the CM Solar Scheme are now closed.' },
    },
    about: {
        heading: 'About the Scheme',
        content: 'The CM Punjab Free Solar Panel Scheme, led by Chief Minister Maryam Nawaz Shareef, is an initiative to provide free solar energy solutions to households across Punjab. The Free Solar Panel Scheme is government’s commitment to promote renewable energy and support modest communities.',
        image: rooftopWide,
        data: {
            benefits_heading: 'Benefits of Solar Energy',
            benefits: [
                'Reduce your electricity bills significantly',
                'Decrease your carbon footprint',
                'Ensure a reliable power supply',
                'Contribute towards greener Punjab',
            ],
        },
    },
    consumers: {
        heading: 'CM Punjab Free Solar Panel Scheme For Consumers',
        content: 'In this scheme Government of Punjab will give up to 100,000 Solar Systems free of cost to the poor households having consumption from 0-200 units through transparent balloting.',
        data: {
            eligibility_heading: 'Eligibility Criteria',
            eligibility_intro: 'Domestic consumers having monthly consumption of up to 200 units under following categories are eligible:',
            eligibility_categories: [
                'Up to - 50 Units (Life Line)',
                '51-100 Units (Life Line)',
                '0-100 Units (Protected)',
                '0-100 Units (Un-protected)',
                '101-200 Units (Protected)',
                '101-200 Units (Unprotected)',
            ],
            eligibility_note: 'Eligibility of domestic consumers will be based on bills for the month of June 2024.',
            load_notice: 'Consumer having sanction load up to 2 KW will be eligible.',
            exclusions_heading: 'Exclusions',
            exclusions: [
                'Domestic consumers involved in electricity theft shall not be eligible.',
                'Domestic consumers having defective meters shall not be eligible.',
                'Domestic consumers having multiple meters at single residence shall not be eligible.',
                'Domestic consumers involved in payment default(more than 3 late payments in 12 months).',
            ],
            helpline_label: 'Call our helpline at',
            helpline: '042-99030204',
            image_tall: rooftopTall,
            image_wide: sunset,
        },
    },
    portal: {
        heading: 'Web Portal',
        content: 'Solar Scheme Enrollment and Processing Stages',
        data: {
            stages: [
                'Registration on Web portal',
                'Add Details',
                'Check Eligibility',
                'Balloting of Registered Consumers',
                'Physical Verification of Qualified Consumers',
                'Successful Installation',
            ],
        },
    },
    faq: { heading: 'Frequently Asked Questions' },
};

export const fallbackSectionsUr = {
    hero: {
        heading: 'وزیر اعلیٰ پنجاب مفت سولر پینل اسکیم',
        content: 'شمسی توانائی کے ذریعے پاکستان کو سرسبز اور پائیدار بنانے کے اقدام میں شامل ہوں۔ بجلی کے بلوں میں بچت کریں اور صاف ستھرے ماحول کے لیے اپنا کردار ادا کریں۔',
        data: {
            eyebrow: 'خوش آمدید',
            registration_notice: 'وزیر اعلیٰ سولر اسکیم کے لیے رجسٹریشن فی الحال بند ہے۔',
        },
    },
    about: {
        heading: 'اسکیم کے بارے میں',
        content: 'وزیر اعلیٰ مریم نواز شریف کی قیادت میں وزیر اعلیٰ پنجاب مفت سولر پینل اسکیم پنجاب بھر کے گھرانوں کو مفت شمسی توانائی کے حل فراہم کرنے کا اقدام ہے۔ یہ اسکیم قابلِ تجدید توانائی کے فروغ اور کم آمدنی والے گھرانوں کی مدد کے لیے حکومت کے عزم کا اظہار ہے۔',
        data: {
            benefits_heading: 'شمسی توانائی کے فوائد',
            benefits: [
                'بجلی کے بلوں میں نمایاں کمی',
                'کاربن کے اخراج میں کمی',
                'بجلی کی قابلِ اعتماد فراہمی',
                'سرسبز پنجاب کے لیے اپنا کردار ادا کریں',
            ],
        },
    },
    consumers: {
        heading: 'صارفین کے لیے وزیر اعلیٰ پنجاب مفت سولر پینل اسکیم',
        content: 'اس اسکیم کے تحت حکومت پنجاب شفاف قرعہ اندازی کے ذریعے 0 سے 200 یونٹ ماہانہ بجلی استعمال کرنے والے مستحق گھرانوں کو 100,000 تک سولر سسٹم مفت فراہم کرے گی۔',
        data: {
            eligibility_heading: 'اہلیت کا معیار',
            eligibility_intro: 'درج ذیل زمروں میں ماہانہ 200 یونٹ تک بجلی استعمال کرنے والے گھریلو صارفین اہل ہیں:',
            eligibility_categories: [
                '50 یونٹ تک (لائف لائن)',
                '51 سے 100 یونٹ (لائف لائن)',
                '0 سے 100 یونٹ (محفوظ)',
                '0 سے 100 یونٹ (غیر محفوظ)',
                '101 سے 200 یونٹ (محفوظ)',
                '101 سے 200 یونٹ (غیر محفوظ)',
            ],
            eligibility_note: 'گھریلو صارفین کی اہلیت جون 2024 کے بجلی کے بلوں کی بنیاد پر طے کی جائے گی۔',
            load_notice: '2 کلو واٹ تک منظور شدہ لوڈ والے صارفین اہل ہوں گے۔',
            exclusions_heading: 'نااہلی کی شرائط',
            exclusions: [
                'بجلی چوری میں ملوث گھریلو صارفین اہل نہیں ہوں گے۔',
                'خراب میٹر رکھنے والے گھریلو صارفین اہل نہیں ہوں گے۔',
                'ایک ہی رہائش گاہ پر متعدد میٹر رکھنے والے صارفین اہل نہیں ہوں گے۔',
                'ادائیگی میں نادہندہ صارفین (12 ماہ میں 3 سے زیادہ تاخیر سے ادائیگیاں) اہل نہیں ہوں گے۔',
            ],
            helpline_label: 'ہماری ہیلپ لائن پر کال کریں',
            helpline: '042-99030204',
            image_tall: rooftopTall,
            image_wide: sunset,
        },
    },
    portal: {
        heading: 'ویب پورٹل',
        content: 'سولر اسکیم میں اندراج اور کارروائی کے مراحل',
        data: {
            stages: [
                'ویب پورٹل پر رجسٹریشن',
                'تفصیلات شامل کریں',
                'اہلیت کی جانچ',
                'رجسٹرڈ صارفین کی قرعہ اندازی',
                'کامیاب صارفین کی موقع پر تصدیق',
                'تنصیب کی تکمیل',
            ],
        },
    },
    faq: { heading: 'اکثر پوچھے گئے سوالات' },
};

export const fallbackFaqs = [
    {
        id: 'what-is-scheme',
        question_en: 'What is the CM Punjab Free Solar Panel Scheme?',
        question_ur: 'وزیر اعلیٰ پنجاب مفت سولر پینل اسکیم کیا ہے؟',
        answer_en: 'The scheme provides up to 100,000 standalone solar systems free of cost to households in Punjab consuming 0-200 electricity units per month.',
        answer_ur: 'اسکیم کے تحت پنجاب میں ماہانہ 0 سے 200 یونٹ بجلی استعمال کرنے والے گھرانوں کو 100,000 تک خودمختار سولر سسٹم مفت فراہم کیے جاتے ہیں۔',
    },
    {
        id: 'who-is-eligible',
        question_en: 'Who is eligible for this scheme?',
        question_ur: 'اس اسکیم کے لیے کون اہل ہے؟',
        answer_en: 'Domestic consumers in Punjab with monthly consumption up to 200 units (based on June 2024 bills) and a sanctioned load up to 2 KW are eligible, excluding cases of electricity theft, defective meters, multiple meters at a single residence, or more than 3 late payments in 12 months.',
        answer_ur: 'پنجاب کے وہ گھریلو صارفین اہل ہیں جن کا ماہانہ استعمال 200 یونٹ تک ہو (جون 2024 کے بل کے مطابق) اور منظور شدہ لوڈ 2 کلو واٹ تک ہو۔ بجلی چوری، خراب میٹر، ایک رہائش گاہ پر متعدد میٹر یا 12 ماہ میں 3 سے زیادہ تاخیر سے ادائیگی کی صورت میں صارف اہل نہیں ہوگا۔',
    },
    {
        id: 'how-to-register',
        question_en: 'How can I register for the scheme?',
        question_ur: 'میں اس اسکیم کے لیے کیسے رجسٹریشن کر سکتا ہوں؟',
        answer_en: 'Registrations for the CM Solar Scheme are currently closed. Previously, eligible consumers registered through the official web portal by submitting their details for eligibility verification and transparent balloting.',
        answer_ur: 'وزیر اعلیٰ سولر اسکیم کے لیے رجسٹریشن فی الحال بند ہے۔ رجسٹریشن کھلی ہونے کے دوران اہل صارفین اپنی تفصیلات جمع کروا کر سرکاری ویب پورٹل کے ذریعے اہلیت کی تصدیق اور شفاف قرعہ اندازی کے لیے درخواست دیتے تھے۔',
    },
    {
        id: 'consumer-categories',
        question_en: 'What categories of electricity consumers are covered under the scheme?',
        question_ur: 'اسکیم میں بجلی کے صارفین کے کون سے زمرے شامل ہیں؟',
        answer_en: 'Eligible domestic categories include Up to 50 Units (Life Line), 51-100 Units (Life Line), 0-100 Units (Protected & Un-protected), and 101-200 Units (Protected & Un-protected).',
        answer_ur: 'اہل گھریلو زمروں میں 50 یونٹ تک (لائف لائن)، 51 سے 100 یونٹ (لائف لائن)، 0 سے 100 یونٹ (محفوظ اور غیر محفوظ)، اور 101 سے 200 یونٹ (محفوظ اور غیر محفوظ) شامل ہیں۔',
    },
];

export function localizedCmsValue(record, field, language, fallback = '') {
    const value = record?.[`${field}_${language}`];
    if (typeof value === 'string' && value.trim()) return value;
    if (typeof fallback === 'string' && fallback.trim()) return fallback;

    return language === 'ur' ? 'اردو ترجمہ دستیاب نہیں۔' : 'Translation unavailable.';
}

export function localizedSettingValue(settings, field, language) {
    const englishValue = settings?.[`${field}_en`];
    if (
        language === 'ur'
        && typeof englishValue === 'string'
        && englishValue.trim()
        && englishValue !== fallbackSettings[`${field}_en`]
        && !(typeof settings?.[`${field}_ur`] === 'string' && settings[`${field}_ur`].trim())
    ) {
        return 'اردو ترجمہ دستیاب نہیں۔';
    }

    return localizedCmsValue(
        settings,
        field,
        language,
        fallbackSettings[`${field}_${language}`],
    );
}

export function resolveSection(section, fallback, fallbackUr, language) {
    const languageFallback = language === 'ur' ? fallbackUr : fallback;
    const localized = (field) => {
        if (language === 'ur') {
            const value = section?.[`${field}_ur`];
            if (typeof value === 'string' && value.trim()) return value;
            const englishValue = section?.[`${field}_en`];
            if (
                typeof englishValue === 'string'
                && englishValue.trim()
                && englishValue !== fallback[field]
            ) {
                return 'اردو ترجمہ دستیاب نہیں۔';
            }
        }

        return localizedCmsValue(section, field, language, languageFallback[field]);
    };
    const storedData = language === 'ur' ? section?.data_ur : section?.data_en;
    const data = storedData && typeof storedData === 'object' ? storedData : {};
    const resolvedData = { ...languageFallback.data, ...data };

    if (language === 'ur' && section?.data_en && typeof section.data_en === 'object') {
        Object.entries(section.data_en).forEach(([key, englishValue]) => {
            const urduValue = data[key];
            if (
                typeof urduValue === 'string' && urduValue.trim()
                || Array.isArray(urduValue) && urduValue.length
            ) {
                return;
            }
            if (JSON.stringify(englishValue) !== JSON.stringify(fallback.data?.[key])) {
                resolvedData[key] = Array.isArray(englishValue)
                    ? englishValue.map(() => 'اردو ترجمہ دستیاب نہیں۔')
                    : 'اردو ترجمہ دستیاب نہیں۔';
            }
        });
    }

    return {
        heading: localized('heading'),
        content: localized('content'),
        image: section?.image_url || fallback.image,
        data: resolvedData,
    };
}
