<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class AdminDashboardController extends Controller
{
    public function metrics(): JsonResponse
    {
        $totalUsers = User::query()->count();
        $activeUsers = User::query()->where('is_active', true)->count();
        $disabledUsers = $totalUsers - $activeUsers;
        $newUsersLast7Days = User::query()
            ->where('created_at', '>=', now()->subDays(7))
            ->count();

        $roles = Role::query()
            ->withCount(['users', 'permissions'])
            ->orderByDesc('is_system')
            ->orderBy('name')
            ->get(['id', 'name', 'display_name', 'is_system']);

        $totalPermissions = Permission::query()->count();

        $recentActivity = ActivityLog::query()
            ->with('user:id,name,email')
            ->orderByDesc('created_at')
            ->limit(15)
            ->get()
            ->map(fn (ActivityLog $log) => [
                'id' => $log->id,
                'action' => $log->action,
                'description' => $log->description,
                'ip_address' => $log->ip_address,
                'created_at' => $log->created_at?->toIso8601String(),
                'user' => $log->user ? [
                    'id' => $log->user->id,
                    'name' => $log->user->name,
                    'email' => $log->user->email,
                ] : null,
            ]);

        return response()->json([
            'success' => true,
            'metrics' => [
                'total_users' => $totalUsers,
                'active_users' => $activeUsers,
                'disabled_users' => $disabledUsers,
                'new_users_last_7_days' => $newUsersLast7Days,
                'total_roles' => $roles->count(),
                'total_permissions' => $totalPermissions,
            ],
            'role_distribution' => $roles,
            'recent_activity' => $recentActivity,
        ]);
    }
}
