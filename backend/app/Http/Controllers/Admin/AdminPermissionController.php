<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Permission;
use App\Models\Role;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminPermissionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->integer('per_page', 15), 1), 100);
        $search = trim((string) $request->input('search', ''));
        $module = trim((string) $request->input('module', ''));

        $query = Permission::query()
            ->with('roles:id,name,display_name,is_system')
            ->orderBy('module')
            ->orderBy('name');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('display_name', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if ($module !== '') {
            $query->where('module', $module);
        }

        $paginator = $query->paginate($perPage);
        $modules = Permission::query()->distinct()->orderBy('module')->pluck('module');

        return response()->json([
            'success' => true,
            'data' => $paginator->items(),
            'modules' => $modules,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function matrix(): JsonResponse
    {
        $permissions = Permission::query()
            ->orderBy('module')
            ->orderBy('name')
            ->get(['id', 'name', 'display_name', 'module', 'description', 'is_system']);

        $roles = Role::query()
            ->with('permissions:id')
            ->orderByDesc('is_system')
            ->orderBy('display_name')
            ->get(['id', 'name', 'display_name', 'is_system'])
            ->map(fn (Role $role) => [
                'id' => $role->id,
                'name' => $role->name,
                'display_name' => $role->display_name,
                'is_system' => $role->is_system,
                'permission_ids' => $role->permissions->pluck('id')->values()->all(),
            ]);

        return response()->json([
            'success' => true,
            'permissions' => $permissions,
            'roles' => $roles,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $normalizedName = strtolower(trim((string) $request->input('name', '')));
        $normalizedModule = strtolower(trim((string) $request->input('module', 'general')));
        $request->merge([
            'name' => $normalizedName,
            'module' => $normalizedModule ?: 'general',
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120', 'regex:/^[a-z0-9:._-]+$/', Rule::unique('permissions', 'name')],
            'display_name' => ['required', 'string', 'max:150'],
            'module' => ['required', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:1000'],
            'role_ids' => ['sometimes', 'array'],
            'role_ids.*' => ['integer', Rule::exists('roles', 'id')],
        ]);

        $permission = Permission::query()->create([
            'name' => $validated['name'],
            'display_name' => $validated['display_name'],
            'module' => $validated['module'],
            'description' => $validated['description'] ?? null,
            'is_system' => false,
        ]);

        if (! empty($validated['role_ids'])) {
            $permission->roles()->sync($validated['role_ids']);
            $newRoleIds = collect($validated['role_ids'])->map(fn ($id) => (int) $id)->unique()->sort()->values()->all();
            AuditLogService::recordCustom(
                action: 'permissions_updated',
                module: 'permissions',
                subject: $permission,
                subjectId: $permission->id,
                oldValues: ['role_ids' => []],
                newValues: ['role_ids' => $newRoleIds],
                description: "Assigned roles to permission '{$permission->name}'.",
            );
        }

        ActivityLog::record(
            'admin.permission_created',
            "Admin created permission '{$permission->name}'.",
            $request->user()->id,
            $request,
            ['permission_id' => $permission->id]
        );

        return response()->json([
            'success' => true,
            'message' => 'Permission created successfully.',
            'permission' => $permission->load('roles:id,name,display_name,is_system'),
        ], 201);
    }

    public function update(Request $request, Permission $permission): JsonResponse
    {
        $normalizedName = $permission->is_system
            ? $permission->name
            : strtolower(trim((string) $request->input('name', $permission->name)));
        $normalizedModule = strtolower(trim((string) $request->input('module', $permission->module)));

        $request->merge([
            'name' => $normalizedName,
            'module' => $normalizedModule ?: $permission->module,
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120', 'regex:/^[a-z0-9:._-]+$/', Rule::unique('permissions', 'name')->ignore($permission->id)],
            'display_name' => ['required', 'string', 'max:150'],
            'module' => ['required', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:1000'],
            'role_ids' => ['sometimes', 'array'],
            'role_ids.*' => ['integer', Rule::exists('roles', 'id')],
        ]);

        $permission->update([
            'name' => $permission->is_system ? $permission->name : $validated['name'],
            'display_name' => $validated['display_name'],
            'module' => $validated['module'],
            'description' => $validated['description'] ?? null,
        ]);

        if ($request->has('role_ids')) {
            $oldRoleIds = $permission->roles()->pluck('roles.id')->map(fn ($id) => (int) $id)->sort()->values()->all();
            $newRoleIds = collect($validated['role_ids'] ?? [])->map(fn ($id) => (int) $id)->unique()->sort()->values()->all();
            $permission->roles()->sync($validated['role_ids'] ?? []);

            if ($oldRoleIds !== $newRoleIds) {
                AuditLogService::recordCustom(
                    action: 'permissions_updated',
                    module: 'permissions',
                    subject: $permission,
                    subjectId: $permission->id,
                    oldValues: ['role_ids' => $oldRoleIds],
                    newValues: ['role_ids' => $newRoleIds],
                    description: "Updated role assignments for permission '{$permission->name}'.",
                );
            }
        }

        ActivityLog::record(
            'admin.permission_updated',
            "Admin updated permission '{$permission->name}'.",
            $request->user()->id,
            $request,
            ['permission_id' => $permission->id]
        );

        return response()->json([
            'success' => true,
            'message' => 'Permission updated successfully.',
            'permission' => $permission->fresh()->load('roles:id,name,display_name,is_system'),
        ]);
    }

    public function assign(Request $request): JsonResponse
    {
        if ($request->has('matrix')) {
            $validated = $request->validate([
                'matrix' => ['required', 'array'],
                'matrix.*' => ['array'],
                'matrix.*.*' => ['integer', Rule::exists('permissions', 'id')],
            ]);

            foreach ($validated['matrix'] as $roleId => $permissionIds) {
                $role = Role::query()->find($roleId);
                if ($role) {
                    $oldPermIds = $role->permissions()->pluck('permissions.id')->map(fn ($id) => (int) $id)->sort()->values()->all();
                    $newPermIds = collect($permissionIds)->map(fn ($id) => (int) $id)->unique()->sort()->values()->all();
                    $role->permissions()->sync($permissionIds);

                    if ($oldPermIds !== $newPermIds) {
                        AuditLogService::recordCustom(
                            action: 'permissions_updated',
                            module: 'roles',
                            subject: $role,
                            subjectId: $role->id,
                            oldValues: ['permission_ids' => $oldPermIds],
                            newValues: ['permission_ids' => $newPermIds],
                            description: "Updated role-permission matrix for role '{$role->name}'.",
                        );
                    }
                }
            }

            ActivityLog::record(
                'admin.permissions_matrix_updated',
                'Admin updated the role-permission access matrix.',
                $request->user()->id,
                $request
            );

            return response()->json([
                'success' => true,
                'message' => 'Permission matrix saved and applied across all roles.',
            ]);
        }

        $validated = $request->validate([
            'permission_id' => ['required', 'integer', Rule::exists('permissions', 'id')],
            'role_ids' => ['required', 'array'],
            'role_ids.*' => ['integer', Rule::exists('roles', 'id')],
        ]);

        $permission = Permission::query()->findOrFail($validated['permission_id']);
        $oldRoleIds = $permission->roles()->pluck('roles.id')->map(fn ($id) => (int) $id)->sort()->values()->all();
        $newRoleIds = collect($validated['role_ids'])->map(fn ($id) => (int) $id)->unique()->sort()->values()->all();
        $permission->roles()->sync($validated['role_ids']);

        if ($oldRoleIds !== $newRoleIds) {
            AuditLogService::recordCustom(
                action: 'permissions_updated',
                module: 'permissions',
                subject: $permission,
                subjectId: $permission->id,
                oldValues: ['role_ids' => $oldRoleIds],
                newValues: ['role_ids' => $newRoleIds],
                description: "Updated role assignments for permission '{$permission->name}'.",
            );
        }

        ActivityLog::record(
            'admin.permission_assigned',
            "Admin updated role assignments for permission '{$permission->name}'.",
            $request->user()->id,
            $request,
            ['permission_id' => $permission->id, 'role_ids' => $validated['role_ids']]
        );

        return response()->json([
            'success' => true,
            'message' => 'Permission assignments updated successfully.',
            'permission' => $permission->fresh()->load('roles:id,name,display_name,is_system'),
        ]);
    }

    public function destroy(Request $request, Permission $permission): JsonResponse
    {
        if ($permission->is_system) {
            return response()->json([
                'success' => false,
                'message' => 'Core system permissions cannot be deleted.',
            ], 422);
        }

        $permissionName = $permission->name;
        $permissionId = $permission->id;

        $permission->roles()->detach();
        $permission->delete();

        ActivityLog::record(
            'admin.permission_deleted',
            "Admin deleted custom permission '{$permissionName}'.",
            $request->user()->id,
            $request,
            ['deleted_permission_id' => $permissionId]
        );

        return response()->json([
            'success' => true,
            'message' => 'Permission deleted successfully.',
        ]);
    }
}
