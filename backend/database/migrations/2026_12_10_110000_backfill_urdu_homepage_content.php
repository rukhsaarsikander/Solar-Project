<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $pageId = DB::table('cms_pages')->where('slug', 'home')->value('id');
        $translations = [
            'hero' => [
                'heading_en' => 'Chief Minister Punjab Free Solar Panel Scheme',
                'heading_ur' => 'وزیر اعلیٰ پنجاب مفت سولر پینل اسکیم',
                'content_en' => 'Join the initiative to make Pakistan greener and more sustainable with solar energy. Save on your electricity bills and contribute to a cleaner environment.',
                'content_ur' => 'شمسی توانائی کے ذریعے پاکستان کو سرسبز اور پائیدار بنانے کے اقدام میں شامل ہوں۔ بجلی کے بلوں میں بچت کریں اور صاف ستھرے ماحول کے لیے اپنا کردار ادا کریں۔',
                'data_en' => [
                    'eyebrow' => 'Welcome To',
                    'registration_notice' => 'Registrations for the CM Solar Scheme are now closed.',
                ],
                'data_ur' => [
                    'eyebrow' => 'خوش آمدید',
                    'registration_notice' => 'وزیر اعلیٰ سولر اسکیم کے لیے رجسٹریشن فی الحال بند ہے۔',
                ],
            ],
            'about' => [
                'heading_en' => 'About the Scheme',
                'heading_ur' => 'اسکیم کے بارے میں',
                'content_en' => 'The CM Punjab Free Solar Panel Scheme, led by Chief Minister Maryam Nawaz Shareef, is an initiative to provide free solar energy solutions to households across Punjab. The Free Solar Panel Scheme is government’s commitment to promote renewable energy and support modest communities.',
                'content_ur' => 'وزیر اعلیٰ مریم نواز شریف کی قیادت میں وزیر اعلیٰ پنجاب مفت سولر پینل اسکیم پنجاب بھر کے گھرانوں کو مفت شمسی توانائی کے حل فراہم کرنے کا اقدام ہے۔ یہ اسکیم قابلِ تجدید توانائی کے فروغ اور کم آمدنی والے گھرانوں کی مدد کے لیے حکومت کے عزم کا اظہار ہے۔',
                'data_en' => [
                    'benefits_heading' => 'Benefits of Solar Energy',
                    'benefits' => [
                        'Reduce your electricity bills significantly',
                        'Decrease your carbon footprint',
                        'Ensure a reliable power supply',
                        'Contribute towards greener Punjab',
                    ],
                ],
                'data_ur' => [
                    'benefits_heading' => 'شمسی توانائی کے فوائد',
                    'benefits' => [
                        'بجلی کے بلوں میں نمایاں کمی',
                        'کاربن کے اخراج میں کمی',
                        'بجلی کی قابلِ اعتماد فراہمی',
                        'سرسبز پنجاب کے لیے اپنا کردار ادا کریں',
                    ],
                ],
            ],
            'consumers' => [
                'heading_en' => 'CM Punjab Free Solar Panel Scheme For Consumers',
                'heading_ur' => 'صارفین کے لیے وزیر اعلیٰ پنجاب مفت سولر پینل اسکیم',
                'content_en' => 'In this scheme Government of Punjab will give up to 100,000 Solar Systems free of cost to the poor households having consumption from 0-200 units through transparent balloting.',
                'content_ur' => 'اس اسکیم کے تحت حکومت پنجاب شفاف قرعہ اندازی کے ذریعے 0 سے 200 یونٹ ماہانہ بجلی استعمال کرنے والے مستحق گھرانوں کو 100,000 تک سولر سسٹم مفت فراہم کرے گی۔',
                'data_en' => [
                    'eligibility_heading' => 'Eligibility Criteria',
                    'eligibility_intro' => 'Domestic consumers having monthly consumption of up to 200 units under following categories are eligible:',
                    'eligibility_categories' => [
                        'Up to - 50 Units (Life Line)',
                        '51-100 Units (Life Line)',
                        '0-100 Units (Protected)',
                        '0-100 Units (Un-protected)',
                        '101-200 Units (Protected)',
                        '101-200 Units (Unprotected)',
                    ],
                    'eligibility_note' => 'Eligibility of domestic consumers will be based on bills for the month of June 2024.',
                    'load_notice' => 'Consumer having sanction load up to 2 KW will be eligible.',
                    'exclusions_heading' => 'Exclusions',
                    'exclusions' => [
                        'Domestic consumers involved in electricity theft shall not be eligible.',
                        'Domestic consumers having defective meters shall not be eligible.',
                        'Domestic consumers having multiple meters at single residence shall not be eligible.',
                        'Domestic consumers involved in payment default(more than 3 late payments in 12 months).',
                    ],
                    'helpline_label' => 'Call our helpline at',
                    'helpline' => '042-99030204',
                ],
                'data_ur' => [
                    'eligibility_heading' => 'اہلیت کا معیار',
                    'eligibility_intro' => 'درج ذیل زمروں میں ماہانہ 200 یونٹ تک بجلی استعمال کرنے والے گھریلو صارفین اہل ہیں:',
                    'eligibility_categories' => [
                        '50 یونٹ تک (لائف لائن)',
                        '51 سے 100 یونٹ (لائف لائن)',
                        '0 سے 100 یونٹ (محفوظ)',
                        '0 سے 100 یونٹ (غیر محفوظ)',
                        '101 سے 200 یونٹ (محفوظ)',
                        '101 سے 200 یونٹ (غیر محفوظ)',
                    ],
                    'eligibility_note' => 'گھریلو صارفین کی اہلیت جون 2024 کے بجلی کے بلوں کی بنیاد پر طے کی جائے گی۔',
                    'load_notice' => '2 کلو واٹ تک منظور شدہ لوڈ والے صارفین اہل ہوں گے۔',
                    'exclusions_heading' => 'نااہلی کی شرائط',
                    'exclusions' => [
                        'بجلی چوری میں ملوث گھریلو صارفین اہل نہیں ہوں گے۔',
                        'خراب میٹر رکھنے والے گھریلو صارفین اہل نہیں ہوں گے۔',
                        'ایک ہی رہائش گاہ پر متعدد میٹر رکھنے والے صارفین اہل نہیں ہوں گے۔',
                        'ادائیگی میں نادہندہ صارفین (12 ماہ میں 3 سے زیادہ تاخیر سے ادائیگیاں) اہل نہیں ہوں گے۔',
                    ],
                    'helpline_label' => 'ہماری ہیلپ لائن پر کال کریں',
                    'helpline' => '042-99030204',
                ],
            ],
            'portal' => [
                'heading_en' => 'Web Portal',
                'heading_ur' => 'ویب پورٹل',
                'content_en' => 'Solar Scheme Enrollment and Processing Stages',
                'content_ur' => 'سولر اسکیم میں اندراج اور کارروائی کے مراحل',
                'data_en' => [
                    'stages' => [
                        'Registration on Web portal',
                        'Add Details',
                        'Check Eligibility',
                        'Balloting of Registered Consumers',
                        'Physical Verification of Qualified Consumers',
                        'Successful Installation',
                    ],
                ],
                'data_ur' => [
                    'stages' => [
                        'ویب پورٹل پر رجسٹریشن',
                        'تفصیلات شامل کریں',
                        'اہلیت کی جانچ',
                        'رجسٹرڈ صارفین کی قرعہ اندازی',
                        'کامیاب صارفین کی موقع پر تصدیق',
                        'تنصیب کی تکمیل',
                    ],
                ],
            ],
            'faq' => [
                'heading_en' => 'Frequently Asked Questions',
                'heading_ur' => 'اکثر پوچھے گئے سوالات',
            ],
        ];

        if ($pageId) {
            foreach ($translations as $sectionKey => $translation) {
                $section = DB::table('cms_page_sections')
                    ->where('cms_page_id', $pageId)
                    ->where('section_key', $sectionKey)
                    ->first();

                if (! $section) {
                    continue;
                }

                $updates = [];
                if ($section->heading_en === $translation['heading_en'] && empty($section->heading_ur)) {
                    $updates['heading_ur'] = $translation['heading_ur'];
                }
                if (
                    isset($translation['content_en'])
                    && $section->content_en === $translation['content_en']
                    && empty($section->content_ur)
                ) {
                    $updates['content_ur'] = $translation['content_ur'];
                }
                if (
                    isset($translation['data_en'])
                    && (is_null($section->data_ur) || $section->data_ur === '')
                    && json_decode((string) $section->data_en, true) === $translation['data_en']
                ) {
                    $updates['data_ur'] = json_encode($translation['data_ur'], JSON_UNESCAPED_UNICODE);
                }

                if ($updates) {
                    $updates['updated_at'] = now();
                    DB::table('cms_page_sections')->where('id', $section->id)->update($updates);
                }
            }
        }

        $faqs = [
            [
                'question_en' => 'What is the CM Punjab Free Solar Panel Scheme?',
                'question_ur' => 'وزیر اعلیٰ پنجاب مفت سولر پینل اسکیم کیا ہے؟',
                'answer_en' => 'The scheme provides up to 100,000 standalone solar systems free of cost to households in Punjab consuming 0-200 electricity units per month.',
                'answer_ur' => 'اسکیم کے تحت پنجاب میں ماہانہ 0 سے 200 یونٹ بجلی استعمال کرنے والے گھرانوں کو 100,000 تک خودمختار سولر سسٹم مفت فراہم کیے جاتے ہیں۔',
            ],
            [
                'question_en' => 'Who is eligible for this scheme?',
                'question_ur' => 'اس اسکیم کے لیے کون اہل ہے؟',
                'answer_en' => 'Domestic consumers in Punjab with monthly consumption up to 200 units (based on June 2024 bills) and a sanctioned load up to 2 KW are eligible, excluding cases of electricity theft, defective meters, multiple meters at a single residence, or more than 3 late payments in 12 months.',
                'answer_ur' => 'پنجاب کے وہ گھریلو صارفین اہل ہیں جن کا ماہانہ استعمال 200 یونٹ تک ہو (جون 2024 کے بل کے مطابق) اور منظور شدہ لوڈ 2 کلو واٹ تک ہو۔ بجلی چوری، خراب میٹر، ایک رہائش گاہ پر متعدد میٹر یا 12 ماہ میں 3 سے زیادہ تاخیر سے ادائیگی کی صورت میں صارف اہل نہیں ہوگا۔',
            ],
            [
                'question_en' => 'How can I register for the scheme?',
                'question_ur' => 'میں اس اسکیم کے لیے کیسے رجسٹریشن کر سکتا ہوں؟',
                'answer_en' => 'Registrations for the CM Solar Scheme are currently closed. Previously, eligible consumers registered through the official web portal by submitting their details for eligibility verification and transparent balloting.',
                'answer_ur' => 'وزیر اعلیٰ سولر اسکیم کے لیے رجسٹریشن فی الحال بند ہے۔ رجسٹریشن کھلی ہونے کے دوران اہل صارفین اپنی تفصیلات جمع کروا کر سرکاری ویب پورٹل کے ذریعے اہلیت کی تصدیق اور شفاف قرعہ اندازی کے لیے درخواست دیتے تھے۔',
            ],
            [
                'question_en' => 'What categories of electricity consumers are covered under the scheme?',
                'question_ur' => 'اسکیم میں بجلی کے صارفین کے کون سے زمرے شامل ہیں؟',
                'answer_en' => 'Eligible domestic categories include Up to 50 Units (Life Line), 51-100 Units (Life Line), 0-100 Units (Protected & Un-protected), and 101-200 Units (Protected & Un-protected).',
                'answer_ur' => 'اہل گھریلو زمروں میں 50 یونٹ تک (لائف لائن)، 51 سے 100 یونٹ (لائف لائن)، 0 سے 100 یونٹ (محفوظ اور غیر محفوظ)، اور 101 سے 200 یونٹ (محفوظ اور غیر محفوظ) شامل ہیں۔',
            ],
        ];

        foreach ($faqs as $faq) {
            $rows = DB::table('cms_faqs')->where('question_en', $faq['question_en'])->get();
            foreach ($rows as $row) {
                $updates = [];
                if (empty($row->question_ur)) {
                    $updates['question_ur'] = $faq['question_ur'];
                }
                if ($row->answer_en === $faq['answer_en'] && empty($row->answer_ur)) {
                    $updates['answer_ur'] = $faq['answer_ur'];
                }
                if ($updates) {
                    $updates['updated_at'] = now();
                    DB::table('cms_faqs')->where('id', $row->id)->update($updates);
                }
            }
        }

        $settings = DB::table('website_settings')->where('id', 1)->first();
        if ($settings) {
            $settingTranslations = [
                'site_name' => [
                    'en' => 'Chief Minister Punjab Free Solar Panel Scheme',
                    'ur' => 'وزیر اعلیٰ پنجاب مفت سولر پینل سکیم',
                ],
                'government_label' => ['en' => 'Government of Punjab', 'ur' => 'حکومت پنجاب'],
                'nav_user_guide' => ['en' => 'User Guide', 'ur' => 'رہنمائی'],
                'nav_application_result' => ['en' => 'Application Result', 'ur' => 'درخواست کا نتیجہ'],
                'nav_login' => ['en' => 'Login', 'ur' => 'لاگ ان'],
                'contact_label' => ['en' => 'For Inquiries:', 'ur' => 'رابطے کے لیے:'],
                'footer_description' => [
                    'en' => 'Join the initiative to make Pakistan greener and more sustainable with solar energy. Save on your electricity bills and contribute to a cleaner environment.',
                    'ur' => 'شمسی توانائی کے ذریعے پاکستان کو سرسبز اور پائیدار بنانے کے اقدام میں شامل ہوں۔ بجلی کے بلوں میں بچت کریں اور صاف ستھرے ماحول کے لیے اپنا کردار ادا کریں۔',
                ],
            ];
            $updates = [];
            foreach ($settingTranslations as $field => $translation) {
                $enField = "{$field}_en";
                $urField = "{$field}_ur";
                if ($settings->{$enField} === $translation['en'] && empty($settings->{$urField})) {
                    $updates[$urField] = $translation['ur'];
                }
            }
            if ($updates) {
                $updates['updated_at'] = now();
                DB::table('website_settings')->where('id', 1)->update($updates);
            }
        }
    }

    public function down(): void
    {
        // Keep translations because administrators may edit them after migration.
    }
};
