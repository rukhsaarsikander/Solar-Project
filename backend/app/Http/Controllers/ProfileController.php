<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Support\LocationValidationRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProfileController extends Controller
{
    public function overview(Request $request): JsonResponse
    {
        $user = $request->user();
        $userPayload = $user->toAuthPayload();

        $checks = [
            [
                'key' => 'contact',
                'label' => 'Verified contact details',
                'completed' => ! empty($user->name) && ! empty($user->email) && ! empty($user->phone),
            ],
            [
                'key' => 'location',
                'label' => 'Country & region configured',
                'completed' => ! empty($user->country) && (
                    $user->country !== 'Pakistan' ||
                    (! empty($user->province_id) && ! empty($user->division_id) && ! empty($user->district_id) && ! empty($user->tehsil_id))
                ),
            ],
            [
                'key' => 'current_address',
                'label' => 'Current residential address',
                'completed' => ! empty(trim((string) $user->current_address)),
            ],
            [
                'key' => 'permanent_address',
                'label' => 'Permanent address',
                'completed' => ! empty(trim((string) $user->permanent_address)),
            ],
        ];

        $completedCount = collect($checks)->where('completed', true)->count();
        $completionPercent = (int) round(($completedCount / count($checks)) * 100);

        $recentActivity = ActivityLog::query()
            ->where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->limit(6)
            ->get(['id', 'action', 'description', 'ip_address', 'created_at']);

        return response()->json([
            'success' => true,
            'user' => $userPayload,
            'profile_completion' => [
                'percentage' => $completionPercent,
                'completed' => $completedCount,
                'total' => count($checks),
                'checks' => $checks,
            ],
            'recent_activity' => $recentActivity,
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $rules = array_merge([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'digits_between:1,11', Rule::unique('users', 'phone')->ignore($user->id)],
        ], LocationValidationRules::rules($request));

        $validated = $request->validate($rules);
        $validated = LocationValidationRules::normalizeLocationFields($validated);

        $user->update($validated);

        ActivityLog::record(
            'profile.updated',
            "{$user->name} updated their profile details.",
            $user->id,
            $request
        );

        return response()->json([
            'success' => true,
            'message' => 'Profile updated successfully.',
            'user' => $user->fresh()->toAuthPayload(),
        ]);
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
            'password' => ['required', 'string', \App\Models\SecuritySetting::passwordRule(), 'confirmed', 'different:current_password'],
        ]);

        \App\Services\PasswordHistory::update($user, [
            'password' => $validated['password'],
        ]);
        app(\App\Services\TrustedDeviceService::class)->revokeAll($user);

        ActivityLog::record(
            'profile.password_changed',
            "{$user->name} updated their account password.",
            $user->id,
            $request
        );

        return response()->json([
            'success' => true,
            'message' => 'Password changed successfully.',
        ]);
    }
}
