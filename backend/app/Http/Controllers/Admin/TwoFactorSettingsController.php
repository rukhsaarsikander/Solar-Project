<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Role;
use App\Models\TwoFactorSetting;
use App\Models\User;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TwoFactorSettingsController extends Controller
{
    public function index(): JsonResponse
    {
        $setting = TwoFactorSetting::current();
        $roles = Role::query()
            ->withCount('users')
            ->orderByDesc('is_system')
            ->orderBy('display_name')
            ->get(['id', 'name', 'display_name', 'description', 'is_system', 'two_factor_required']);

        return response()->json([
            'success' => true,
            'global_enabled' => (bool) $setting->global_enabled,
            'updated_at' => $setting->updated_at?->toIso8601String(),
            'roles' => $roles,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'global_enabled' => ['required', 'boolean'],
            'mandatory_role_ids' => ['present', 'array'],
            'mandatory_role_ids.*' => ['integer', Rule::exists('roles', 'id')],
        ]);

        $setting = TwoFactorSetting::current();
        $oldGlobal = (bool) $setting->global_enabled;
        $oldMandatoryRoleIds = Role::query()
            ->where('two_factor_required', true)
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->sort()
            ->values()
            ->all();

        $newGlobal = (bool) $validated['global_enabled'];
        $newMandatoryRoleIds = collect($validated['mandatory_role_ids'])
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->sort()
            ->values()
            ->all();

        DB::transaction(function () use ($setting, $newGlobal, $newMandatoryRoleIds, $request): void {
            $setting->update([
                'global_enabled' => $newGlobal,
                'updated_by' => $request->user()->id,
            ]);

            Role::query()->update(['two_factor_required' => false]);
            if (! empty($newMandatoryRoleIds)) {
                Role::query()
                    ->whereIn('id', $newMandatoryRoleIds)
                    ->update(['two_factor_required' => true]);
            }
        });

        AuditLogService::recordCustom(
            action: 'two_factor_settings_updated',
            module: 'security',
            subject: $setting,
            subjectId: $setting->id,
            oldValues: [
                'global_enabled' => $oldGlobal,
                'mandatory_role_ids' => $oldMandatoryRoleIds,
            ],
            newValues: [
                'global_enabled' => $newGlobal,
                'mandatory_role_ids' => $newMandatoryRoleIds,
            ],
            description: 'Updated global and role-based two-factor authentication settings.',
        );

        ActivityLog::record(
            'admin.two_factor_settings_updated',
            sprintf(
                'Admin updated 2FA settings (global: %s, mandatory roles: %d).',
                $newGlobal ? 'enabled' : 'disabled',
                count($newMandatoryRoleIds)
            ),
            $request->user()->id,
            $request,
            [
                'global_enabled' => $newGlobal,
                'mandatory_role_ids' => $newMandatoryRoleIds,
            ]
        );

        return $this->index();
    }

    public function users(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->integer('per_page', 10), 1), 100);
        $search = trim((string) $request->input('search', ''));
        $status = trim((string) $request->input('status', ''));

        $query = User::query()
            ->with('roles:id,name,display_name,two_factor_required')
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($status === 'enabled') {
            $query->where('two_factor_enabled', true);
        } elseif ($status === 'disabled') {
            $query->where('two_factor_enabled', false);
        } elseif ($status === 'pending_mandatory') {
            $query->where('two_factor_enabled', false)
                ->whereHas('roles', fn ($q) => $q->where('two_factor_required', true));
        }

        $paginator = $query->paginate($perPage);
        $globalEnabled = TwoFactorSetting::isGlobalEnabled();

        $items = collect($paginator->items())->map(function (User $user) use ($globalEnabled): array {
            $requiredByRole = $globalEnabled && $user->roles->contains('two_factor_required', true);

            return [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'is_active' => (bool) $user->is_active,
                'two_factor_enabled' => (bool) $user->two_factor_enabled,
                'two_factor_required' => $requiredByRole,
                'two_factor_confirmed_at' => $user->two_factor_confirmed_at?->toIso8601String(),
                'roles' => $user->roles->map(fn (Role $role) => [
                    'id' => $role->id,
                    'name' => $role->name,
                    'display_name' => $role->display_name,
                    'two_factor_required' => (bool) $role->two_factor_required,
                ])->values()->all(),
            ];
        })->values();

        return response()->json([
            'success' => true,
            'global_enabled' => $globalEnabled,
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }
}
