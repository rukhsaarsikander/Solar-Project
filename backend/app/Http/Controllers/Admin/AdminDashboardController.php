<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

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

    public function districtUsers(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'district_id' => ['nullable', 'integer', 'exists:tbl_district,Id'],
        ]);

        $districts = DB::table('tbl_district as districts')
            ->join('tbl_province as provinces', 'provinces.id', '=', 'districts.province_id')
            ->leftJoin('users', 'users.district_id', '=', 'districts.Id')
            ->whereRaw('LOWER(provinces.name) = ?', ['punjab'])
            ->where('districts.active', 'Y')
            ->groupBy('districts.Id', 'districts.district_name', 'districts.urdu_name')
            ->orderBy('districts.district_name')
            ->get([
                'districts.Id as id',
                'districts.district_name as name',
                'districts.urdu_name as name_ur',
                DB::raw('COUNT(users.id) as user_count'),
            ])
            ->map(fn ($district) => [
                'id' => (int) $district->id,
                'name' => $district->name,
                'name_ur' => $district->name_ur,
                'map_name' => $this->districtMapName($district->name),
                'user_count' => (int) $district->user_count,
            ]);

        $users = collect();
        if (! empty($validated['district_id'])) {
            $users = User::query()
                ->where('district_id', $validated['district_id'])
                ->orderByDesc('created_at')
                ->get(['id', 'name', 'email', 'phone', 'is_active', 'created_at'])
                ->map(fn (User $user) => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'is_active' => (bool) $user->is_active,
                    'registered_at' => $user->created_at?->toIso8601String(),
                ]);
        }

        return response()->json([
            'success' => true,
            'districts' => $districts,
            'users' => $users,
            'generated_at' => now()->toIso8601String(),
        ]);
    }

    private function districtMapName(string $name): string
    {
        $normalized = strtoupper(trim($name));

        return match ($normalized) {
            'D.G. KHAN', 'DG KHAN', 'D G KHAN' => 'DERA GHAZI KHAN',
            'MANDI BAHUDDIN', 'MANDI BAHA-UD-DIN' => 'MANDI BAHAUDDIN',
            'RAHIMYAR KHAN', 'RAHIM YAR KHAN' => 'RAHIM YAR KHAN',
            'TOBA TEK SING', 'T.T. SINGH', 'T.T SINGH' => 'TOBA TEK SINGH',
            'LEIAH' => 'LAYYAH',
            default => $normalized,
        };
    }
}
