<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\CmsPage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CmsPageController extends Controller
{
    // List all pages
    public function index(): JsonResponse
    {
        $pages = CmsPage::with('sections')->latest()->get();

        return response()->json([
            'success' => true,
            'data' => $pages,
        ]);
    }

    // Show one page
    public function show(CmsPage $cmsPage): JsonResponse
    {
        $cmsPage->load('sections');
        $cmsPage->sections->transform(function ($section) {
            $section->image_url = $section->image_path
                ? Storage::disk('public')->url($section->image_path)
                : null;

            return $section;
        });

        return response()->json([
            'success' => true,
            'data' => $cmsPage,
        ]);
    }

    // Create a page
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title_en' => ['required', 'string', 'max:255'],
            'title_ur' => ['nullable', 'string', 'max:255'],
            'slug' => ['required', 'string', 'max:255', 'alpha_dash', 'unique:cms_pages,slug'],
            'status' => ['sometimes', Rule::in(['draft', 'published'])],
        ]);

        $page = DB::transaction(function () use ($validated) {
            if (($validated['status'] ?? 'draft') === 'published') {
                $validated['published_at'] = now();
            }

            return CmsPage::create($validated);
        });

        ActivityLog::record(
            'admin.cms_page_created',
            "Admin created CMS page '{$page->title_en}'.",
            $request->user()->id,
            $request,
            ['page_id' => $page->id, 'slug' => $page->slug]
        );

        return response()->json([
            'success' => true,
            'message' => 'CMS page created successfully.',
            'data' => $page,
        ], 201);
    }

    // Update a page
    public function update(Request $request, CmsPage $cmsPage): JsonResponse
    {
        $validated = $request->validate([
            'title_en' => ['sometimes', 'required', 'string', 'max:255'],
            'title_ur' => ['sometimes', 'nullable', 'string', 'max:255'],
            'slug' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                'alpha_dash',
                Rule::unique('cms_pages', 'slug')->ignore($cmsPage->id),
            ],
            'status' => ['sometimes', Rule::in(['draft', 'published'])],
        ]);

        DB::transaction(function () use ($cmsPage, &$validated) {
            if (isset($validated['status'])) {
                if ($validated['status'] === 'published' && $cmsPage->status !== 'published') {
                    $validated['published_at'] = now();
                } elseif ($validated['status'] === 'draft') {
                    $validated['published_at'] = null;
                }
            }

            $cmsPage->update($validated);
        });

        ActivityLog::record(
            'admin.cms_page_updated',
            "Admin updated CMS page '{$cmsPage->title_en}'.",
            $request->user()->id,
            $request,
            ['page_id' => $cmsPage->id]
        );

        return response()->json([
            'success' => true,
            'message' => 'CMS page updated successfully.',
            'data' => $cmsPage->fresh('sections'),
        ]);
    }

    // Delete a page and its sections
    public function destroy(Request $request, CmsPage $cmsPage): JsonResponse
    {
        $pageId = $cmsPage->id;
        $pageTitle = $cmsPage->title_en;
        $imagePaths = $cmsPage->sections()->whereNotNull('image_path')->pluck('image_path');

        DB::transaction(function () use ($cmsPage) {
            $cmsPage->delete();
        });
        foreach ($imagePaths as $imagePath) {
            Storage::disk('public')->delete($imagePath);
        }

        ActivityLog::record(
            'admin.cms_page_deleted',
            "Admin deleted CMS page '{$pageTitle}'.",
            $request->user()->id,
            $request,
            ['page_id' => $pageId]
        );

        return response()->json([
            'success' => true,
            'message' => 'CMS page deleted successfully.',
        ]);
    }

    // Publish a page
    public function publish(Request $request, CmsPage $cmsPage): JsonResponse
    {
        $cmsPage->update([
            'status' => 'published',
            'published_at' => $cmsPage->published_at ?? now(),
        ]);

        ActivityLog::record(
            'admin.cms_page_published',
            "Admin published CMS page '{$cmsPage->title_en}'.",
            $request->user()->id,
            $request,
            ['page_id' => $cmsPage->id]
        );

        return response()->json([
            'success' => true,
            'message' => 'CMS page published successfully.',
            'data' => $cmsPage->fresh(),
        ]);
    }

    // Unpublish a page
    public function unpublish(Request $request, CmsPage $cmsPage): JsonResponse
    {
        $cmsPage->update([
            'status' => 'draft',
            'published_at' => null,
        ]);

        ActivityLog::record(
            'admin.cms_page_unpublished',
            "Admin unpublished CMS page '{$cmsPage->title_en}'.",
            $request->user()->id,
            $request,
            ['page_id' => $cmsPage->id]
        );

        return response()->json([
            'success' => true,
            'message' => 'CMS page unpublished successfully.',
            'data' => $cmsPage->fresh(),
        ]);
    }

    // Create a section
    public function storeSection(Request $request, CmsPage $cmsPage): JsonResponse
    {
        $this->decodeSectionData($request);
        $validated = $request->validate([
            'section_key' => ['nullable', 'string', 'max:100', 'alpha_dash'],
            'heading_en' => ['nullable', 'string', 'max:255'],
            'heading_ur' => ['nullable', 'string', 'max:255'],
            'content_en' => ['nullable', 'string'],
            'content_ur' => ['nullable', 'string'],
            'image' => ['nullable', 'image', 'max:5120'],
            'data_en' => ['nullable', 'array'],
            'data_ur' => ['nullable', 'array'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if ($request->hasFile('image')) {
            $validated['image_path'] = $request->file('image')->store('cms', 'public');
        }
        unset($validated['image']);

        $section = $cmsPage->sections()->create($validated);

        ActivityLog::record(
            'admin.cms_section_created',
            "Admin created a section for CMS page '{$cmsPage->title_en}'.",
            $request->user()->id,
            $request,
            ['page_id' => $cmsPage->id, 'section_id' => $section->id]
        );

        return response()->json([
            'success' => true,
            'message' => 'Page section created successfully.',
            'data' => $section->setAttribute(
                'image_url',
                $section->image_path ? Storage::disk('public')->url($section->image_path) : null
            ),
        ], 201);
    }

    // Update a section
    public function updateSection(
        Request $request,
        CmsPage $cmsPage,
        int $sectionId
    ): JsonResponse {
        $section = $cmsPage->sections()
            ->whereKey($sectionId)
            ->firstOrFail();

        $this->decodeSectionData($request);
        $validated = $request->validate([
            'section_key' => ['sometimes', 'nullable', 'string', 'max:100', 'alpha_dash'],
            'heading_en' => ['sometimes', 'nullable', 'string', 'max:255'],
            'heading_ur' => ['sometimes', 'nullable', 'string', 'max:255'],
            'content_en' => ['sometimes', 'nullable', 'string'],
            'content_ur' => ['sometimes', 'nullable', 'string'],
            'image' => ['nullable', 'image', 'max:5120'],
            'remove_image' => ['sometimes', 'boolean'],
            'data_en' => ['sometimes', 'nullable', 'array'],
            'data_ur' => ['sometimes', 'nullable', 'array'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $oldImagePath = $section->image_path;
        if ($request->hasFile('image')) {
            $validated['image_path'] = $request->file('image')->store('cms', 'public');
        } elseif ($request->boolean('remove_image')) {
            $validated['image_path'] = null;
        }
        unset($validated['image'], $validated['remove_image']);

        $section->update($validated);
        if ($oldImagePath && $section->image_path !== $oldImagePath) {
            Storage::disk('public')->delete($oldImagePath);
        }

        ActivityLog::record(
            'admin.cms_section_updated',
            "Admin updated a section of CMS page '{$cmsPage->title_en}'.",
            $request->user()->id,
            $request,
            ['page_id' => $cmsPage->id, 'section_id' => $section->id]
        );

        return response()->json([
            'success' => true,
            'message' => 'Page section updated successfully.',
            'data' => $section->fresh()->setAttribute(
                'image_url',
                $section->image_path ? Storage::disk('public')->url($section->image_path) : null
            ),
        ]);
    }

    // Delete a section
    public function destroySection(
        Request $request,
        CmsPage $cmsPage,
        int $sectionId
    ): JsonResponse {
        $section = $cmsPage->sections()
            ->whereKey($sectionId)
            ->firstOrFail();

        $sectionId = $section->id;
        $imagePath = $section->image_path;
        $section->delete();
        if ($imagePath) {
            Storage::disk('public')->delete($imagePath);
        }

        ActivityLog::record(
            'admin.cms_section_deleted',
            "Admin deleted a section from CMS page '{$cmsPage->title_en}'.",
            $request->user()->id,
            $request,
            ['page_id' => $cmsPage->id, 'section_id' => $sectionId]
        );

        return response()->json([
            'success' => true,
            'message' => 'Page section deleted successfully.',
        ]);
    }

    private function decodeSectionData(Request $request): void
    {
        foreach (['data_en', 'data_ur'] as $field) {
            $value = $request->input($field);
            if (! is_string($value)) {
                continue;
            }

            try {
                $request->merge([$field => json_decode($value, true, 512, JSON_THROW_ON_ERROR)]);
            } catch (\JsonException) {
                throw ValidationException::withMessages([
                    $field => ['The section data must contain valid JSON.'],
                ]);
            }
        }
    }
}
