<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\DistrictManagerAssignment;
use App\Models\Role;
use App\Models\User;
use App\Services\AuditLogService;
use App\Support\LocationValidationRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Spatie\Permission\PermissionRegistrar;

class AdminUserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->integer('per_page', 10), 1), 100);
        $search = trim((string) $request->input('search', ''));
        $roleFilter = trim((string) $request->input('role', ''));
        $statusFilter = trim((string) $request->input('status', ''));

        $query = User::query()
            ->with(['roles.permissions', 'province', 'division', 'district', 'tehsil'])
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        if ($roleFilter !== '') {
            $query->whereHas('roles', function ($q) use ($roleFilter) {
                if (is_numeric($roleFilter)) {
                    $q->where('roles.id', (int) $roleFilter);
                } else {
                    $q->where('roles.name', $roleFilter);
                }
            });
        }

        if ($statusFilter === 'active') {
            $query->where('is_active', true);
        } elseif ($statusFilter === 'disabled') {
            $query->where('is_active', false);
        }

        $paginator = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data' => collect($paginator->items())->map(fn (User $user) => $user->toAuthPayload())->values(),
            'password_generator' => \App\Models\SecuritySetting::policy()['password_generator']
                && ($request->user()->hasPermission('users:create') || $request->user()->hasPermission('users:update')),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function generatePassword(): JsonResponse
    {
        $policy = \App\Models\SecuritySetting::policy();
        abort_unless($policy['password_generator'], 403);

        do {
            $password = \Illuminate\Support\Str::password(max(20, $policy['password_min_length']));
        } while (\Illuminate\Support\Facades\Validator::make(['password' => $password], [
            'password' => [\App\Models\SecuritySetting::passwordRule()],
        ])->fails());

        return response()->json(['password' => $password])->header('Cache-Control', 'no-store');
    }

    public function store(Request $request): JsonResponse
    {
        $rules = array_merge([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')],
            'phone' => ['required', 'string', 'digits_between:1,11', Rule::unique('users', 'phone')],
            'password' => ['required', 'string', \App\Models\SecuritySetting::passwordRule()],
            'is_active' => ['sometimes', 'boolean'],
            'role_ids' => ['required', 'array', 'min:1'],
            'role_ids.*' => ['integer', Rule::exists('roles', 'id')->whereNull('deleted_at')],
        ], LocationValidationRules::rules($request, countryRequired: false));

        $validated = $request->validate($rules);
        $validated['country'] = $validated['country'] ?: 'Other';
        $validated = LocationValidationRules::normalizeLocationFields($validated);
        $validated['is_active'] = $request->has('is_active') ? (bool) $validated['is_active'] : true;

        $roleIds = $validated['role_ids'];
        if (! $request->user()->hasRole('super-admin')) {
            $applicantRoleId = Role::query()->where('name', 'applicant')->value('id');
            abort_unless($applicantRoleId && collect($roleIds)->map(fn ($id) => (int) $id)->unique()->values()->all() === [(int) $applicantRoleId], 403, 'Only Super Admin can assign administrative roles.');
        }
        unset($validated['role_ids']);

        $user = User::query()->create($validated);
        $user->forceFill(['email_verified_at' => now()])->save();
        $user->syncRoles($roleIds);
        $this->syncDistrictManagerAssignment($user, $request->user());
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $normalizedRoleIds = array_values(array_map('intval', $roleIds));
        sort($normalizedRoleIds);
        AuditLogService::recordCustom(
            action: 'roles_updated',
            module: 'users',
            subject: $user,
            subjectId: $user->id,
            oldValues: ['role_ids' => []],
            newValues: ['role_ids' => $normalizedRoleIds],
            description: "Assigned initial roles for user {$user->email}.",
        );

        ActivityLog::record(
            'admin.user_created',
            "Admin created user {$user->name} ({$user->email}).",
            $request->user()->id,
            $request,
            ['target_user_id' => $user->id]
        );

        return response()->json([
            'success' => true,
            'message' => 'User created successfully.',
            'user' => $user->fresh()->toAuthPayload(),
        ], 201);
    }

    public function show(User $user): JsonResponse
    {
        return response()->json([
            'success' => true,
            'user' => $user->toAuthPayload(),
        ]);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        if ($user->hasRole('super-admin') && ! $request->user()->hasRole('super-admin')) {
            return response()->json([
                'success' => false,
                'message' => 'Only Super Admin can modify a Super Admin account.',
            ], 403);
        }

        $rules = array_merge([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['required', 'string', 'digits_between:1,11', Rule::unique('users', 'phone')->ignore($user->id)],
            'password' => ['nullable', 'string', \App\Models\SecuritySetting::passwordRule()],
            'is_active' => ['sometimes', 'boolean'],
            'role_ids' => ['required', 'array', 'min:1'],
            'role_ids.*' => ['integer', Rule::exists('roles', 'id')->whereNull('deleted_at')],
        ], LocationValidationRules::rules($request, countryRequired: false));

        $validated = $request->validate($rules);
        $validated['country'] = $validated['country'] ?: ($user->country ?: 'Other');
        $validated = LocationValidationRules::normalizeLocationFields($validated);

        $isSelf = $user->id === $request->user()->id;

        if ($isSelf && array_key_exists('is_active', $validated) && ! $validated['is_active']) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot disable your own account.',
            ], 422);
        }

        if ($isSelf) {
            $protectedRoleIds = Role::query()->whereIn('name', ['super-admin', 'admin'])->pluck('id')->map(fn ($id) => (int) $id)->all();
            if ($user->roles()->whereIn('name', ['super-admin', 'admin'])->exists()
                && empty(array_intersect($protectedRoleIds, array_map('intval', $validated['role_ids'])))) {
                return response()->json([
                    'success' => false,
                    'message' => 'You cannot remove the administrator role from your own account.',
                ], 422);
            }
        }

        if (empty($validated['password'])) {
            unset($validated['password']);
        }

        $roleIds = $validated['role_ids'];
        if (! $request->user()->hasRole('super-admin')) {
            $currentRoleIds = $user->roles()->pluck('roles.id')->map(fn ($id) => (int) $id)->sort()->values()->all();
            $requestedRoleIds = collect($roleIds)->map(fn ($id) => (int) $id)->unique()->sort()->values()->all();
            abort_unless($currentRoleIds === $requestedRoleIds, 403, 'Only Super Admin can change role assignments.');
        }
        unset($validated['role_ids']);

        $oldRoleIds = $user->roles()->pluck('roles.id')->map(fn ($id) => (int) $id)->sort()->values()->all();
        $newRoleIds = collect($roleIds)->map(fn ($id) => (int) $id)->unique()->sort()->values()->all();

        \App\Services\PasswordHistory::update($user, $validated);
        $user->syncRoles($roleIds);
        $this->syncDistrictManagerAssignment($user, $request->user());
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        if ($oldRoleIds !== $newRoleIds) {
            AuditLogService::recordCustom(
                action: 'roles_updated',
                module: 'users',
                subject: $user,
                subjectId: $user->id,
                oldValues: ['role_ids' => $oldRoleIds],
                newValues: ['role_ids' => $newRoleIds],
                description: "Updated role assignments for user {$user->email}.",
            );
        }

        if (! $user->is_active) {
            $user->tokens()->delete();
        }

        ActivityLog::record(
            'admin.user_updated',
            "Admin updated user {$user->name} ({$user->email}).",
            $request->user()->id,
            $request,
            ['target_user_id' => $user->id]
        );

        return response()->json([
            'success' => true,
            'message' => 'User updated successfully.',
            'user' => $user->fresh()->toAuthPayload(),
        ]);
    }

    public function toggleStatus(Request $request, User $user): JsonResponse
    {
        if ($user->hasRole('super-admin') && ! $request->user()->hasRole('super-admin')) {
            return response()->json([
                'success' => false,
                'message' => 'Only Super Admin can change the status of a Super Admin account.',
            ], 403);
        }

        if ($user->id === $request->user()->id) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot disable or toggle your own account status.',
            ], 422);
        }

        $user->forceFill(['is_active' => ! $user->is_active])->save();

        if (! $user->is_active) {
            $user->tokens()->delete();
        }

        $statusLabel = $user->is_active ? 'activated' : 'disabled';

        ActivityLog::record(
            'admin.user_status_toggled',
            "Admin {$statusLabel} user {$user->name} ({$user->email}).",
            $request->user()->id,
            $request,
            ['target_user_id' => $user->id, 'is_active' => $user->is_active]
        );

        return response()->json([
            'success' => true,
            'message' => "User account {$statusLabel}.",
            'user' => $user->fresh()->toAuthPayload(),
        ]);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        if ($user->hasRole('super-admin') && ! $request->user()->hasRole('super-admin')) {
            return response()->json([
                'success' => false,
                'message' => 'Only Super Admin can delete a Super Admin account.',
            ], 403);
        }

        if ($user->id === $request->user()->id) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot delete your own account.',
            ], 422);
        }

        $deletedEmail = $user->email;
        $deletedName = $user->name;
        $deletedId = $user->id;

        $user->tokens()->delete();
        $user->roles()->detach();
        $user->delete();

        ActivityLog::record(
            'admin.user_deleted',
            "Admin deleted user {$deletedName} ({$deletedEmail}).",
            $request->user()->id,
            $request,
            ['deleted_user_id' => $deletedId]
        );

        return response()->json([
            'success' => true,
            'message' => 'User deleted successfully.',
        ]);
    }

    /** Keep the audited district assignment aligned with User Management. */
    private function syncDistrictManagerAssignment(User $user, User $actor): void
    {
        $current = DistrictManagerAssignment::query()
            ->where('manager_id', $user->id)
            ->where('is_active', true)
            ->first();

        if (! $user->hasRole('district-manager') || ! $user->district_id) {
            if ($current) {
                $current->update(['is_active' => false, 'ended_at' => now()]);
            }
            return;
        }

        if ($current && (int) $current->district_id === (int) $user->district_id) {
            return;
        }

        DB::transaction(function () use ($user, $actor, $current) {
            if ($current) {
                $current->update(['is_active' => false, 'ended_at' => now()]);
            }

            DistrictManagerAssignment::query()
                ->where('district_id', $user->district_id)
                ->where('is_active', true)
                ->get()
                ->each(fn (DistrictManagerAssignment $assignment) => $assignment->update([
                    'is_active' => false,
                    'ended_at' => now(),
                ]));

            $assignment = DistrictManagerAssignment::create([
                'district_id' => $user->district_id,
                'manager_id' => $user->id,
                'assigned_by' => $actor->id,
                'assigned_at' => now(),
                'is_active' => true,
                'remarks' => 'Synchronized from User Management.',
            ]);

            AuditLogService::recordCustom(
                action: 'manager_assigned',
                module: 'installations',
                subject: $assignment,
                subjectId: $assignment->id,
                oldValues: $current?->toArray(),
                newValues: $assignment->toArray(),
                description: "{$user->name} assigned as DCO through User Management.",
                explicitActor: $actor,
            );
        });
    }
}
