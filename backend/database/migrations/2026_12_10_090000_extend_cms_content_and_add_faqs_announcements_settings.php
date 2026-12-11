<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cms_page_sections', function (Blueprint $table) {
            $table->string('section_key', 100)->nullable()->index();
            $table->json('data_en')->nullable();
            $table->json('data_ur')->nullable();
        });

        Schema::create('cms_faqs', function (Blueprint $table) {
            $table->id();
            $table->text('question_en');
            $table->text('question_ur')->nullable();
            $table->longText('answer_en');
            $table->longText('answer_ur')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('cms_announcements', function (Blueprint $table) {
            $table->id();
            $table->string('title_en');
            $table->string('title_ur')->nullable();
            $table->longText('content_en');
            $table->longText('content_ur')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamp('published_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
        });

        Schema::create('website_settings', function (Blueprint $table) {
            $table->id();
            $table->string('site_name_en')->default('Chief Minister Punjab Free Solar Panel Scheme');
            $table->string('site_name_ur')->nullable();
            $table->string('government_label_en')->default('Government of Punjab');
            $table->string('government_label_ur')->nullable();
            $table->string('nav_user_guide_en')->default('User Guide');
            $table->string('nav_user_guide_ur')->nullable();
            $table->string('nav_application_result_en')->default('Application Result');
            $table->string('nav_application_result_ur')->nullable();
            $table->string('nav_login_en')->default('Login');
            $table->string('nav_login_ur')->nullable();
            $table->string('contact_label_en')->default('For Inquiries:');
            $table->string('contact_label_ur')->nullable();
            $table->string('contact_email')->nullable();
            $table->string('contact_phone', 50)->nullable();
            $table->text('contact_address_en')->nullable();
            $table->text('contact_address_ur')->nullable();
            $table->longText('footer_description_en')->nullable();
            $table->longText('footer_description_ur')->nullable();
            $table->string('logo_path')->nullable();
            $table->string('logo_white_path')->nullable();
            $table->timestamps();
        });

        $now = now();
        DB::table('cms_pages')->insertOrIgnore([
            'title_en' => 'Home',
            'title_ur' => 'صفحہ اول',
            'slug' => 'home',
            'status' => 'published',
            'published_at' => $now,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
        DB::table('website_settings')->insertOrIgnore([
            'id' => 1,
            'site_name_en' => 'Chief Minister Punjab Free Solar Panel Scheme',
            'government_label_en' => 'Government of Punjab',
            'nav_user_guide_en' => 'User Guide',
            'nav_application_result_en' => 'Application Result',
            'nav_login_en' => 'Login',
            'contact_label_en' => 'For Inquiries:',
            'contact_email' => 'support@cmsolarscheme.punjab.gov.pk',
            'contact_phone' => '042-99030204',
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('website_settings');
        Schema::dropIfExists('cms_announcements');
        Schema::dropIfExists('cms_faqs');

        Schema::table('cms_page_sections', function (Blueprint $table) {
            $table->dropIndex(['section_key']);
            $table->dropColumn(['section_key', 'data_en', 'data_ur']);
        });
    }
};
