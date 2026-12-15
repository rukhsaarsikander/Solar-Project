<?php

namespace Tests\Feature;

use App\Models\CmsPage;
use App\Models\CmsPageSection;
use App\Models\CmsFaq;
use App\Models\CmsAnnouncement;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Models\WebsiteSetting;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CmsContentTest extends TestCase
{
    use DatabaseTransactions;

    public function test_install_provides_editable_homepage_content_and_faqs(): void
    {
        $this->getJson('/api/public/pages/home')
            ->assertOk()
            ->assertJsonPath('data.status', 'published')
            ->assertJsonPath('data.sections.0.section_key', 'hero')
            ->assertJsonPath('data.sections.0.heading_ur', 'وزیر اعلیٰ پنجاب مفت سولر پینل اسکیم')
            ->assertJsonPath('data.sections.0.data_ur.eyebrow', 'خوش آمدید')
            ->assertJsonCount(5, 'data.sections');
        $this->getJson('/api/public/faqs')
            ->assertOk()
            ->assertJsonPath('data.0.question_ur', 'وزیر اعلیٰ پنجاب مفت سولر پینل اسکیم کیا ہے؟')
            ->assertJsonCount(4, 'data');
    }

    public function test_public_page_exposes_only_active_sections_in_display_order(): void
    {
        $page = CmsPage::query()->create([
            'title_en' => 'Home',
            'slug' => 'homepage-public-test',
            'status' => 'published',
            'published_at' => now(),
        ]);
        $page->sections()->create([
            'heading_en' => 'Later section',
            'sort_order' => 20,
            'is_active' => true,
        ]);
        $page->sections()->create([
            'heading_en' => 'First section',
            'sort_order' => 10,
            'is_active' => true,
        ]);
        $page->sections()->create([
            'heading_en' => 'Inactive section',
            'sort_order' => 0,
            'is_active' => false,
        ]);

        $this->getJson('/api/public/pages/homepage-public-test')
            ->assertOk()
            ->assertJsonCount(2, 'data.sections')
            ->assertJsonPath('data.sections.0.heading_en', 'First section')
            ->assertJsonPath('data.sections.1.heading_en', 'Later section');

        CmsPage::query()->whereKey($page->id)->update(['status' => 'draft']);
        $this->getJson('/api/public/pages/homepage-public-test')->assertNotFound();
        $this->getJson('/api/public/pages/missing-public-page')->assertNotFound();
    }

    public function test_public_pages_index_lists_only_published_pages_with_active_sections(): void
    {
        Storage::fake('public');

        $published = CmsPage::query()->create([
            'title_en' => 'About Scheme Test',
            'title_ur' => 'اسکیم کے بارے میں',
            'slug' => 'about-scheme-index-test',
            'status' => 'published',
            'published_at' => now(),
        ]);
        $published->sections()->create([
            'heading_en' => 'Section Two',
            'sort_order' => 2,
            'is_active' => true,
        ]);
        $published->sections()->create([
            'heading_en' => 'Section One',
            'heading_ur' => 'پہلا حصہ',
            'image_path' => 'cms/test-banner.png',
            'sort_order' => 1,
            'is_active' => true,
        ]);
        $published->sections()->create([
            'heading_en' => 'Hidden Section',
            'sort_order' => 0,
            'is_active' => false,
        ]);

        $draft = CmsPage::query()->create([
            'title_en' => 'Secret Draft',
            'slug' => 'secret-draft-index-test',
            'status' => 'draft',
        ]);

        $indexResponse = $this->getJson('/api/public/pages')->assertOk();
        $pages = collect($indexResponse->json('data'));

        $foundPublished = $pages->firstWhere('slug', 'about-scheme-index-test');
        $this->assertNotNull($foundPublished);
        $this->assertCount(2, $foundPublished['sections']);
        $this->assertSame('Section One', $foundPublished['sections'][0]['heading_en']);
        $this->assertSame('Section Two', $foundPublished['sections'][1]['heading_en']);
        $this->assertStringContainsString('cms/test-banner.png', $foundPublished['sections'][0]['image_url']);

        $this->assertNull($pages->firstWhere('slug', $draft->slug));
        $this->getJson('/api/public/pages/'.$draft->slug)->assertNotFound();
    }

    public function test_public_cms_apis_return_english_and_urdu_content_without_losing_unicode(): void
    {
        $page = CmsPage::query()->create([
            'title_en' => 'Homepage',
            'title_ur' => 'صفحہ اول',
            'slug' => 'homepage-language-test',
            'status' => 'published',
            'published_at' => now(),
        ]);
        $page->sections()->create([
            'heading_en' => 'Solar scheme',
            'heading_ur' => 'سولر اسکیم',
            'content_en' => 'Welcome',
            'content_ur' => 'خوش آمدید',
            'data_en' => ['eyebrow' => 'Welcome'],
            'data_ur' => ['eyebrow' => 'خوش آمدید'],
            'is_active' => true,
        ]);

        $this->getJson('/api/public/pages/homepage-language-test')
            ->assertOk()
            ->assertJsonPath('data.sections.0.heading_en', 'Solar scheme')
            ->assertJsonPath('data.sections.0.heading_ur', 'سولر اسکیم')
            ->assertJsonPath('data.sections.0.content_ur', 'خوش آمدید')
            ->assertJsonPath('data.sections.0.data_ur.eyebrow', 'خوش آمدید');

        $faq = CmsFaq::query()->create([
            'question_en' => 'Question?',
            'question_ur' => 'سوال؟',
            'answer_en' => 'Answer.',
            'answer_ur' => 'جواب۔',
            'sort_order' => 999,
            'is_active' => true,
        ]);
        $faqResponse = $this->getJson('/api/public/faqs')->assertOk();
        $faqData = collect($faqResponse->json('data'))->firstWhere('id', $faq->id);
        $this->assertSame('Question?', $faqData['question_en']);
        $this->assertSame('سوال؟', $faqData['question_ur']);
        $this->assertSame('جواب۔', $faqData['answer_ur']);

        $announcement = CmsAnnouncement::query()->create([
            'title_en' => 'Notice',
            'title_ur' => 'اعلان',
            'content_en' => 'Details',
            'content_ur' => 'تفصیلات',
            'is_active' => true,
        ]);
        $announcementResponse = $this->getJson('/api/public/announcements')->assertOk();
        $announcementData = collect($announcementResponse->json('data'))
            ->firstWhere('id', $announcement->id);
        $this->assertSame('اعلان', $announcementData['title_ur']);
        $this->assertSame('تفصیلات', $announcementData['content_ur']);

        $settings = WebsiteSetting::query()->firstOrFail();
        $settings->site_name_ur = 'وزیر اعلیٰ پنجاب مفت سولر پینل سکیم';
        $settings->save();
        $this->getJson('/api/public/settings')
            ->assertOk()
            ->assertJsonPath('data.site_name_ur', 'وزیر اعلیٰ پنجاب مفت سولر پینل سکیم');
    }

    public function test_cms_admin_can_manage_pages_sections_and_upload_images(): void
    {
        Storage::fake('public');
        $admin = $this->createCmsAdmin();
        $this->actingAs($admin, 'sanctum');

        $this->postJson('/api/admin/cms/pages', [
            'title_en' => 'Homepage',
            'title_ur' => 'صفحہ اول',
            'slug' => 'homepage-crud-test',
        ])->assertCreated();

        $page = CmsPage::query()->where('slug', 'homepage-crud-test')->firstOrFail();
        $this->putJson('/api/admin/cms/pages/'.$page->id, [
            'title_en' => 'Homepage updated',
        ])->assertOk()->assertJsonPath('data.title_en', 'Homepage updated');

        $response = $this->post('/api/admin/cms/pages/'.$page->id.'/sections', [
            'section_key' => 'hero',
            'heading_en' => 'Welcome',
            'heading_ur' => 'خوش آمدید',
            'content_en' => 'Homepage copy',
            'data_en' => '{"eyebrow":"Welcome"}',
            'sort_order' => 0,
            'is_active' => 1,
            'image' => UploadedFile::fake()->image('hero.png'),
        ], ['Accept' => 'application/json']);
        $response->assertCreated()->assertJsonPath('data.section_key', 'hero');
        $sectionId = $response->json('data.id');
        $section = CmsPageSection::query()->findOrFail($sectionId);
        Storage::disk('public')->assertExists($section->image_path);
        $this->assertSame(['eyebrow' => 'Welcome'], $section->data_en);

        $this->putJson('/api/admin/cms/pages/'.$page->id.'/sections/'.$sectionId, [
            'heading_en' => 'Updated welcome',
            'is_active' => false,
        ])->assertOk();
        $this->patchJson('/api/admin/cms/pages/'.$page->id.'/publish')->assertOk();
        $this->getJson('/api/public/pages/homepage-crud-test')
            ->assertOk()
            ->assertJsonCount(0, 'data.sections');
        $this->patchJson('/api/admin/cms/pages/'.$page->id.'/unpublish')->assertOk();
        $this->deleteJson('/api/admin/cms/pages/'.$page->id.'/sections/'.$sectionId)->assertOk();
        $this->deleteJson('/api/admin/cms/pages/'.$page->id)->assertOk();
        $this->assertDatabaseHas('activity_logs', ['action' => 'admin.cms_section_created']);
    }

    public function test_faqs_announcements_and_website_settings_are_managed_and_public(): void
    {
        Storage::fake('public');
        $this->actingAs($this->createCmsAdmin(), 'sanctum');

        $faq = $this->postJson('/api/admin/cms/faqs', [
            'question_en' => 'Question?',
            'question_ur' => 'سوال؟',
            'answer_en' => 'Answer.',
            'answer_ur' => 'جواب۔',
            'sort_order' => 2,
            'is_active' => true,
        ])->assertCreated()->json('data.id');
        $faqResponse = $this->getJson('/api/public/faqs')->assertOk();
        $this->assertTrue(collect($faqResponse->json('data'))->contains('id', $faq));
        $this->putJson('/api/admin/cms/faqs/'.$faq, ['is_active' => false])->assertOk();
        $faqResponse = $this->getJson('/api/public/faqs')->assertOk();
        $this->assertFalse(collect($faqResponse->json('data'))->contains('id', $faq));
        $this->deleteJson('/api/admin/cms/faqs/'.$faq)->assertOk();

        $announcement = $this->postJson('/api/admin/cms/announcements', [
            'title_en' => 'Notice',
            'content_en' => 'Notice details',
            'is_active' => true,
            'sort_order' => 1,
        ])->assertCreated()->json('data.id');
        $this->getJson('/api/public/announcements')
            ->assertOk()
            ->assertJsonPath('data.0.title_en', 'Notice');
        $this->putJson('/api/admin/cms/announcements/'.$announcement, ['is_active' => false])->assertOk();
        $this->getJson('/api/public/announcements')->assertJsonCount(0, 'data');
        $this->deleteJson('/api/admin/cms/announcements/'.$announcement)->assertOk();

        $settingsResponse = $this->post('/api/admin/cms/settings', [
            'site_name_en' => 'Updated website title',
            'logo' => UploadedFile::fake()->image('logo.png'),
        ], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.site_name_en', 'Updated website title')
            ->assertJsonStructure(['data' => ['logo_path', 'logo_url']]);
        Storage::disk('public')->assertExists($settingsResponse->json('data.logo_path'));
        $this->getJson('/api/public/settings')
            ->assertOk()
            ->assertJsonPath('data.site_name_en', 'Updated website title');
        $this->assertDatabaseHas('activity_logs', ['action' => 'admin.cms_settings_updated']);
    }

    public function test_cms_admin_routes_require_authentication_and_permission(): void
    {
        $this->getJson('/api/admin/cms/pages')->assertUnauthorized();
        $this->get('/api/admin/cms/pages')
            ->assertUnauthorized()
            ->assertJson(['message' => 'Unauthenticated.']);

        $user = User::query()->create([
            'name' => 'Regular user',
            'email' => 'regular@example.com',
            'phone' => '03000000002',
            'password' => 'Password123!',
            'is_active' => true,
        ]);
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/admin/cms/pages')
            ->assertForbidden();
    }

    private function createCmsAdmin(): User
    {
        $permission = Permission::query()->firstOrCreate(
            ['name' => 'cms:pages'],
            [
                'display_name' => 'Manage website content',
                'module' => 'CMS',
                'description' => 'Manage CMS content.',
                'is_system' => true,
            ]
        );
        $role = Role::query()->create([
            'name' => 'cms-admin',
            'display_name' => 'CMS Administrator',
            'is_system' => true,
        ]);
        $role->permissions()->attach($permission->id);

        $admin = User::query()->create([
            'name' => 'CMS Administrator',
            'email' => 'cms-admin@example.com',
            'phone' => '03000000001',
            'password' => 'Password123!',
            'is_active' => true,
        ]);
        $admin->forceFill(['email_verified_at' => now()])->save();
        $admin->roles()->attach($role->id);

        return $admin;
    }
}
