<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $homeId = DB::table('cms_pages')->where('slug', 'home')->value('id');
        if ($homeId && ! DB::table('cms_page_sections')->where('cms_page_id', $homeId)->exists()) {
            $now = now();
            $sections = [
                [
                    'section_key' => 'hero',
                    'heading_en' => 'Chief Minister Punjab Free Solar Panel Scheme',
                    'content_en' => 'Join the initiative to make Pakistan greener and more sustainable with solar energy. Save on your electricity bills and contribute to a cleaner environment.',
                    'data_en' => [
                        'eyebrow' => 'Welcome To',
                        'registration_notice' => 'Registrations for the CM Solar Scheme are now closed.',
                    ],
                    'sort_order' => 10,
                ],
                [
                    'section_key' => 'about',
                    'heading_en' => 'About the Scheme',
                    'content_en' => 'The CM Punjab Free Solar Panel Scheme, led by Chief Minister Maryam Nawaz Shareef, is an initiative to provide free solar energy solutions to households across Punjab. The Free Solar Panel Scheme is government’s commitment to promote renewable energy and support modest communities.',
                    'data_en' => [
                        'benefits_heading' => 'Benefits of Solar Energy',
                        'benefits' => [
                            'Reduce your electricity bills significantly',
                            'Decrease your carbon footprint',
                            'Ensure a reliable power supply',
                            'Contribute towards greener Punjab',
                        ],
                    ],
                    'sort_order' => 20,
                ],
                [
                    'section_key' => 'consumers',
                    'heading_en' => 'CM Punjab Free Solar Panel Scheme For Consumers',
                    'content_en' => 'In this scheme Government of Punjab will give up to 100,000 Solar Systems free of cost to the poor households having consumption from 0-200 units through transparent balloting.',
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
                    'sort_order' => 30,
                ],
                [
                    'section_key' => 'portal',
                    'heading_en' => 'Web Portal',
                    'content_en' => 'Solar Scheme Enrollment and Processing Stages',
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
                    'sort_order' => 40,
                ],
                [
                    'section_key' => 'faq',
                    'heading_en' => 'Frequently Asked Questions',
                    'sort_order' => 50,
                ],
            ];

            foreach ($sections as $section) {
                DB::table('cms_page_sections')->insert([
                    'cms_page_id' => $homeId,
                    'section_key' => $section['section_key'],
                    'heading_en' => $section['heading_en'],
                    'content_en' => $section['content_en'] ?? null,
                    'data_en' => isset($section['data_en']) ? json_encode($section['data_en']) : null,
                    'sort_order' => $section['sort_order'],
                    'is_active' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }

        if (! DB::table('cms_faqs')->exists()) {
            $now = now();
            $faqs = [
                [
                    'question_en' => 'What is the CM Punjab Free Solar Panel Scheme?',
                    'answer_en' => 'The scheme provides up to 100,000 standalone solar systems free of cost to households in Punjab consuming 0-200 electricity units per month.',
                ],
                [
                    'question_en' => 'Who is eligible for this scheme?',
                    'answer_en' => 'Domestic consumers in Punjab with monthly consumption up to 200 units (based on June 2024 bills) and a sanctioned load up to 2 KW are eligible, excluding cases of electricity theft, defective meters, multiple meters at a single residence, or more than 3 late payments in 12 months.',
                ],
                [
                    'question_en' => 'How can I register for the scheme?',
                    'answer_en' => 'Registrations for the CM Solar Scheme are currently closed. Previously, eligible consumers registered through the official web portal by submitting their details for eligibility verification and transparent balloting.',
                ],
                [
                    'question_en' => 'What categories of electricity consumers are covered under the scheme?',
                    'answer_en' => 'Eligible domestic categories include Up to 50 Units (Life Line), 51-100 Units (Life Line), 0-100 Units (Protected & Un-protected), and 101-200 Units (Protected & Un-protected).',
                ],
            ];

            foreach ($faqs as $index => $faq) {
                DB::table('cms_faqs')->insert([
                    ...$faq,
                    'sort_order' => ($index + 1) * 10,
                    'is_active' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }

        DB::table('website_settings')
            ->where('id', 1)
            ->whereNull('footer_description_en')
            ->update([
                'footer_description_en' => 'Join the initiative to make Pakistan greener and more sustainable with solar energy. Save on your electricity bills and contribute to a cleaner environment.',
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        // This data migration leaves starter content in place to avoid removing later edits.
    }
};
