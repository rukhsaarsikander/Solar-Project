<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\CmsAnnouncement;
use App\Models\CmsFaq;
use App\Models\WebsiteSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class CmsManagementController extends Controller
{
    public function faqs(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => CmsFaq::query()->orderBy('sort_order')->orderBy('id')->get(),
        ]);
    }

    public function storeFaq(Request $request): JsonResponse
    {
        $faq = CmsFaq::query()->create($request->validate([
            'question_en' => ['required', 'string', 'max:2000'],
            'question_ur' => ['nullable', 'string', 'max:2000'],
            'answer_en' => ['required', 'string'],
            'answer_ur' => ['nullable', 'string'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]));

        $this->log($request, 'admin.cms_faq_created', 'Created a CMS FAQ.', ['faq_id' => $faq->id]);

        return response()->json(['success' => true, 'data' => $faq], 201);
    }

    public function updateFaq(Request $request, CmsFaq $faq): JsonResponse
    {
        $faq->update($request->validate([
            'question_en' => ['sometimes', 'required', 'string', 'max:2000'],
            'question_ur' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'answer_en' => ['sometimes', 'required', 'string'],
            'answer_ur' => ['sometimes', 'nullable', 'string'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]));

        $this->log($request, 'admin.cms_faq_updated', 'Updated a CMS FAQ.', ['faq_id' => $faq->id]);

        return response()->json(['success' => true, 'data' => $faq->fresh()]);
    }

    public function destroyFaq(Request $request, CmsFaq $faq): JsonResponse
    {
        $faqId = $faq->id;
        $faq->delete();
        $this->log($request, 'admin.cms_faq_deleted', 'Deleted a CMS FAQ.', ['faq_id' => $faqId]);

        return response()->json(['success' => true, 'message' => 'FAQ deleted successfully.']);
    }

    public function announcements(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => CmsAnnouncement::query()->orderBy('sort_order')->orderBy('id')->get(),
        ]);
    }

    public function storeAnnouncement(Request $request): JsonResponse
    {
        $announcement = CmsAnnouncement::query()->create($request->validate([
            'title_en' => ['required', 'string', 'max:255'],
            'title_ur' => ['nullable', 'string', 'max:255'],
            'content_en' => ['required', 'string'],
            'content_ur' => ['nullable', 'string'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
            'published_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date', 'after_or_equal:published_at'],
        ]));

        $this->log(
            $request,
            'admin.cms_announcement_created',
            'Created a CMS announcement.',
            ['announcement_id' => $announcement->id]
        );

        return response()->json(['success' => true, 'data' => $announcement], 201);
    }

    public function updateAnnouncement(Request $request, CmsAnnouncement $announcement): JsonResponse
    {
        $announcement->update($request->validate([
            'title_en' => ['sometimes', 'required', 'string', 'max:255'],
            'title_ur' => ['sometimes', 'nullable', 'string', 'max:255'],
            'content_en' => ['sometimes', 'required', 'string'],
            'content_ur' => ['sometimes', 'nullable', 'string'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
            'published_at' => ['sometimes', 'nullable', 'date'],
            'expires_at' => ['sometimes', 'nullable', 'date', 'after_or_equal:published_at'],
        ]));

        $this->log(
            $request,
            'admin.cms_announcement_updated',
            'Updated a CMS announcement.',
            ['announcement_id' => $announcement->id]
        );

        return response()->json(['success' => true, 'data' => $announcement->fresh()]);
    }

    public function destroyAnnouncement(Request $request, CmsAnnouncement $announcement): JsonResponse
    {
        $announcementId = $announcement->id;
        $announcement->delete();
        $this->log(
            $request,
            'admin.cms_announcement_deleted',
            'Deleted a CMS announcement.',
            ['announcement_id' => $announcementId]
        );

        return response()->json(['success' => true, 'message' => 'Announcement deleted successfully.']);
    }

    public function settings(): JsonResponse
    {
        return response()->json(['success' => true, 'data' => $this->getSettings()]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $settings = $this->getSettings();
        $validated = $request->validate([
            'site_name_en' => ['sometimes', 'required', 'string', 'max:255'],
            'site_name_ur' => ['sometimes', 'nullable', 'string', 'max:255'],
            'government_label_en' => ['sometimes', 'required', 'string', 'max:255'],
            'government_label_ur' => ['sometimes', 'nullable', 'string', 'max:255'],
            'nav_user_guide_en' => ['sometimes', 'required', 'string', 'max:255'],
            'nav_user_guide_ur' => ['sometimes', 'nullable', 'string', 'max:255'],
            'nav_application_result_en' => ['sometimes', 'required', 'string', 'max:255'],
            'nav_application_result_ur' => ['sometimes', 'nullable', 'string', 'max:255'],
            'nav_login_en' => ['sometimes', 'required', 'string', 'max:255'],
            'nav_login_ur' => ['sometimes', 'nullable', 'string', 'max:255'],
            'contact_label_en' => ['sometimes', 'required', 'string', 'max:255'],
            'contact_label_ur' => ['sometimes', 'nullable', 'string', 'max:255'],
            'contact_email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'contact_phone' => ['sometimes', 'nullable', 'string', 'max:50'],
            'contact_address_en' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'contact_address_ur' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'footer_description_en' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'footer_description_ur' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'registration_login_enabled' => ['sometimes', 'required', 'boolean'],
            'logo' => ['nullable', 'image', 'max:5120'],
            'logo_white' => ['nullable', 'image', 'max:5120'],
        ]);

        $oldLogoPaths = [];
        foreach (['logo' => 'logo_path', 'logo_white' => 'logo_white_path'] as $input => $column) {
            if ($request->hasFile($input)) {
                $oldLogoPaths[] = $settings->{$column};
                $validated[$column] = $request->file($input)->store('cms/settings', 'public');
            }
        }
        unset($validated['logo'], $validated['logo_white']);

        $settings->update($validated);
        foreach ($oldLogoPaths as $path) {
            if ($path && ! in_array($path, [$settings->logo_path, $settings->logo_white_path], true)) {
                Storage::disk('public')->delete($path);
            }
        }

        $this->log($request, 'admin.cms_settings_updated', 'Updated website settings.');

        return response()->json(['success' => true, 'data' => $settings->fresh()]);
    }

    private function getSettings(): WebsiteSetting
    {
        return WebsiteSetting::query()->firstOrCreate(
            ['id' => 1],
            [
                'site_name_en' => 'Chief Minister Punjab Free Solar Panel Scheme',
                'government_label_en' => 'Government of Punjab',
                'nav_user_guide_en' => 'User Guide',
                'nav_application_result_en' => 'Application Result',
                'nav_login_en' => 'Login',
                'contact_label_en' => 'For Inquiries:',
            ]
        );
    }

    private function log(Request $request, string $action, string $description, array $metadata = []): void
    {
        ActivityLog::record($action, $description, $request->user()->id, $request, $metadata);
    }
}
