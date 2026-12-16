<?php

namespace Database\Seeders;

use App\Models\CmsPage;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CmsDefaultsSeeder extends Seeder
{
    public function run(): void
    {
        CmsPage::query()->firstOrCreate(
            ['slug' => 'home'],
            [
                'title_en' => 'Home',
                'title_ur' => 'صفحہ اول',
                'status' => 'published',
                'published_at' => now(),
            ]
        );

        DB::table('website_settings')->insertOrIgnore([
            'id' => 1,
            'site_name_en' => 'Chief Minister Punjab Free Solar Panel Scheme',
            'site_name_ur' => 'وزیر اعلیٰ پنجاب مفت سولر پینل سکیم',
            'government_label_en' => 'Government of Punjab',
            'government_label_ur' => 'حکومت پنجاب',
            'nav_user_guide_en' => 'User Guide',
            'nav_user_guide_ur' => 'رہنمائی',
            'nav_application_result_en' => 'Application Result',
            'nav_application_result_ur' => 'درخواست کا نتیجہ',
            'nav_login_en' => 'Login',
            'nav_login_ur' => 'لاگ ان',
            'contact_label_en' => 'For Inquiries:',
            'contact_label_ur' => 'رابطے کے لیے:',
            'contact_email' => 'support@cmsolarscheme.punjab.gov.pk',
            'contact_phone' => '042-99030204',
            'footer_description_en' => 'Join the initiative to make Pakistan greener and more sustainable with solar energy. Save on your electricity bills and contribute to a cleaner environment.',
            'footer_description_ur' => 'شمسی توانائی کے ذریعے پاکستان کو سرسبز اور پائیدار بنانے کے اقدام میں شامل ہوں۔ بجلی کے بلوں میں بچت کریں اور صاف ستھرے ماحول کے لیے اپنا کردار ادا کریں۔',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
