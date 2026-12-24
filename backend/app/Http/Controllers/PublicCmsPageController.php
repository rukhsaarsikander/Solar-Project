<?php

namespace App\Http\Controllers;

use App\Models\CmsPage;
use App\Models\CmsAnnouncement;
use App\Models\CmsFaq;
use App\Models\WebsiteSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;

class PublicCmsPageController extends Controller
{
    public function index(): JsonResponse
    {
        $pages = CmsPage::query()
            ->where('status', 'published')
            ->with([
                'sections' => function ($query) {
                    $query->where('is_active', true)
                        ->orderBy('sort_order')
                        ->orderBy('id');
                },
            ])
            ->orderBy('id')
            ->get();

        $pages->each(fn (CmsPage $page) => $this->addImageUrls($page));

        return response()->json(['success' => true, 'data' => $pages]);
    }

    public function show(string $slug): JsonResponse
    {
        $page = CmsPage::query()
            ->where('slug', $slug)
            ->where('status', 'published')
            ->with([
                'sections' => function ($query) {
                    $query->where('is_active', true)
                        ->orderBy('sort_order')
                        ->orderBy('id');
                }
            ])
            ->firstOrFail();

        $this->addImageUrls($page);

        return response()->json([
            'success' => true,
            'data' => $page,
        ]);
    }

    public function faqs(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => CmsFaq::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get(),
        ]);
    }

    public function announcements(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => CmsAnnouncement::query()
                ->where('is_active', true)
                ->where(function ($query) {
                    $query->whereNull('published_at')
                        ->orWhere('published_at', '<=', now());
                })
                ->where(function ($query) {
                    $query->whereNull('expires_at')
                        ->orWhere('expires_at', '>=', now());
                })
                ->orderBy('sort_order')
                ->orderByDesc('published_at')
                ->orderBy('id')
                ->get(),
        ]);
    }

    public function settings(): JsonResponse
    {
        $settings = WebsiteSetting::query()->first();
        $closingDate = \App\Models\SecuritySetting::policy()['registration_closing_date'];
        $registrationOpen = ($settings?->registration_login_enabled ?? true)
            && ($closingDate === null || now(config('app.timezone'))->toDateString() <= $closingDate);

        return response()->json([
            'success' => true,
            'data' => $settings,
            'registration_open' => $registrationOpen,
        ]);
    }

    private function addImageUrls(CmsPage $page): void
    {
        $page->sections->transform(function ($section) {
            $section->image_url = $section->image_path
                ? Storage::disk('public')->url($section->image_path)
                : null;

            return $section;
        });
    }
}
