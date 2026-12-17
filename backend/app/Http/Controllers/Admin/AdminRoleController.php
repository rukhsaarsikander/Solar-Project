<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Role;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminRoleController extends Controller
{
    public function options(): JsonResponse
    {
        $roles = Role::query()
            ->orderByDesc('is_system')
            ->orderBy('display_name')
            ->get(['id', 'name', 'display_name', 'is_system']);

        return response()->json([
            'success' => true,
            'roles' => $roles,
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->integer('per_page', 12), 1), 100);
        $search = trim((string) $request->input('search', ''));

        $query = Role::query()
            ->with('permissions:id,name,display_name,module')
            ->withCount(['users', 'permissions'])
            ->orderByDesc('is_system')
            ->orderBy('display_name');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('display_name', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        $paginator = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data' => $paginator->items(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $request->merge([
            'name' => Str::slug((string) $request->input('name', ''), '_'),
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100', 'regex:/^[a-z0-9_-]+$/', Rule::unique('roles', 'name')],
            'display_name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:1000'],
            'permission_ids' => ['sometimes', 'array'],
            'permission_ids.*' => ['integer', Rule::exists('permissions', 'id')],
        ]);

        $role = Role::query()->create([
            'name' => $validated['name'],
            'display_name' => $validated['display_name'],
            'description' => $validated['description'] ?? null,
            'is_system' => false,
        ]);

        if (! empty($validated['permission_ids'])) {
            $role->permissions()->sync($validated['permission_ids']);
            $assignedIds = collect($validated['permission_ids'])->map(fn ($id) => (int) $id)->unique()->sort()->values()->all();
            AuditLogService::recordCustom(
                action: 'permissions_updated',
                module: 'roles',
                subject: $role,
                subjectId: $role->id,
                oldValues: ['permission_ids' => []],
                newValues: ['permission_ids' => $assignedIds],
                description: "Assigned permissions to role '{$role->name}'.",
            );
        }

        ActivityLog::record(
            'admin.role_created',
            "Admin created role '{$role->display_name}' ({$role->name}).",
            $request->user()->id,
            $request,
            ['role_id' => $role->id]
        );

        return response()->json([
            'success' => true,
            'message' => 'Role created successfully.',
            'role' => $role->load('permissions:id,name,display_name,module')->loadCount(['users', 'permissions']),
        ], 201);
    }

    public function update(Request $request, Role $role): JsonResponse
    {
        $slugInput = $role->is_system
            ? $role->name
            : Str::slug((string) $request->input('name', $role->name), '_');

        $request->merge(['name' => $slugInput]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100', 'regex:/^[a-z0-9_-]+$/', Rule::unique('roles', 'name')->ignore($role->id)],
            'display_name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:1000'],
            'permission_ids' => ['sometimes', 'array'],
            'permission_ids.*' => ['integer', Rule::exists('permissions', 'id')],
        ]);

        $role->update([
            'name' => $role->is_system ? $role->name : $validated['name'],
            'display_name' => $validated['display_name'],
            'description' => $validated['description'] ?? null,
        ]);

        if ($request->has('permission_ids')) {
            $oldPermIds = $role->permissions()->pluck('permissions.id')->map(fn ($id) => (int) $id)->sort()->values()->all();
            $newPermIds = collect($validated['permission_ids'] ?? [])->map(fn ($id) => (int) $id)->unique()->sort()->values()->all();
            $role->permissions()->sync($validated['permission_ids'] ?? []);

            if ($oldPermIds !== $newPermIds) {
                AuditLogService::recordCustom(
                    action: 'permissions_updated',
                    module: 'roles',
                    subject: $role,
                    subjectId: $role->id,
                    oldValues: ['permission_ids' => $oldPermIds],
                    newValues: ['permission_ids' => $newPermIds],
                    description: "Updated permissions for role '{$role->name}'.",
                );
            }
        }

        ActivityLog::record(
            'admin.role_updated',
            "Admin updated role '{$role->display_name}' ({$role->name}).",
            $request->user()->id,
            $request,
            ['role_id' => $role->id]
        );

        return response()->json([
            'success' => true,
            'message' => 'Role updated successfully.',
            'role' => $role->fresh()->load('permissions:id,name,display_name,module')->loadCount(['users', 'permissions']),
        ]);
    }

    public function syncPermissions(Request $request, Role $role): JsonResponse
    {
        $validated = $request->validate([
            'permission_ids' => ['required', 'array'],
            'permission_ids.*' => ['integer', Rule::exists('permissions', 'id')],
        ]);

        $oldPermIds = $role->permissions()->pluck('permissions.id')->map(fn ($id) => (int) $id)->sort()->values()->all();
        $newPermIds = collect($validated['permission_ids'])->map(fn ($id) => (int) $id)->unique()->sort()->values()->all();
        $role->permissions()->sync($validated['permission_ids']);

        if ($oldPermIds !== $newPermIds) {
            AuditLogService::recordCustom(
                action: 'permissions_updated',
                module: 'roles',
                subject: $role,
                subjectId: $role->id,
                oldValues: ['permission_ids' => $oldPermIds],
                newValues: ['permission_ids' => $newPermIds],
                description: "Synced permissions for role '{$role->name}'.",
            );
        }

        ActivityLog::record(
            'admin.role_permissions_synced',
            "Admin updated permissions for role '{$role->display_name}'.",
            $request->user()->id,
            $request,
            ['role_id' => $role->id, 'permission_count' => count($validated['permission_ids'])]
        );

        return response()->json([
            'success' => true,
            'message' => 'Role permissions updated successfully.',
            'role' => $role->fresh()->load('permissions:id,name,display_name,module')->loadCount(['users', 'permissions']),
        ]);
    }

    public function destroy(Request $request, Role $role): JsonResponse
    {
        if ($role->is_system) {
            return response()->json([
                'success' => false,
                'message' => 'Core system roles cannot be deleted.',
            ], 422);
        }

        $roleName = $role->display_name;
        $roleId = $role->id;

        $role->users()->detach();
        $role->permissions()->detach();
        $role->delete();

        ActivityLog::record(
            'admin.role_deleted',
            "Admin deleted custom role '{$roleName}'.",
            $request->user()->id,
            $request,
            ['deleted_role_id' => $roleId]
        );

        return response()->json([
            'success' => true,
            'message' => 'Role deleted successfully.',
        ]);
    }
}
