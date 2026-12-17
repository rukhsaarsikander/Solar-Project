<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class RbacBootstrapService
{
    private static bool $checkedThisRequest = false;

    public const DEFAULT_PERMISSIONS = [
        [
            'name' => 'dashboard:view',
            'display_name' => 'View User Dashboard',
            'module' => 'dashboard',
            'description' => 'Access the standard user dashboard overview.',
            'is_system' => true,
        ],
        [
            'name' => 'profile:read',
            'display_name' => 'Read Own Profile',
            'module' => 'profile',
            'description' => 'View personal profile and location details.',
            'is_system' => true,
        ],
        [
            'name' => 'profile:update',
            'display_name' => 'Update Own Profile',
            'module' => 'profile',
            'description' => 'Edit personal profile details and change own password.',
            'is_system' => true,
        ],
        [
            'name' => 'admin:dashboard',
            'display_name' => 'Access Admin Dashboard',
            'module' => 'dashboard',
            'description' => 'View system metrics, role summaries, and recent activity logs.',
            'is_system' => true,
        ],
        [
            'name' => 'users:read',
            'display_name' => 'View Users',
            'module' => 'users',
            'description' => 'Browse, search, and inspect user accounts.',
            'is_system' => true,
        ],
        [
            'name' => 'users:create',
            'display_name' => 'Create Users',
            'module' => 'users',
            'description' => 'Create new user accounts and assign initial roles.',
            'is_system' => true,
        ],
        [
            'name' => 'users:update',
            'display_name' => 'Update Users',
            'module' => 'users',
            'description' => 'Edit user details, change roles, and toggle active status.',
            'is_system' => true,
        ],
        [
            'name' => 'users:delete',
            'display_name' => 'Delete Users',
            'module' => 'users',
            'description' => 'Permanently delete user accounts.',
            'is_system' => true,
        ],
        [
            'name' => 'roles:manage',
            'display_name' => 'Manage Roles',
            'module' => 'roles',
            'description' => 'Create, edit, delete custom roles and map permissions to roles.',
            'is_system' => true,
        ],
        [
            'name' => 'permissions:manage',
            'display_name' => 'Manage Permissions',
            'module' => 'permissions',
            'description' => 'View, create, edit, delete, and assign granular permissions across roles.',
            'is_system' => true,
        ],
        [
            'name' => 'cms:pages',
            'display_name' => 'Manage Website Content',
            'module' => 'CMS',
            'description' => 'Create, update, publish and delete website pages and content.',
            'is_system' => true,
        ],
        [
            'name' => 'phases:manage',
            'display_name' => 'Manage Scheme Phases',
            'module' => 'solar_scheme',
            'description' => 'Create, update, activate, and deactivate solar scheme phases.',
            'is_system' => true,
        ],
        [
            'name' => 'applications:read',
            'display_name' => 'View Solar Applications',
            'module' => 'solar_scheme',
            'description' => 'Browse, search, and review submitted solar scheme applications.',
            'is_system' => true,
        ],
        [
            'name' => 'applications:review',
            'display_name' => 'Review Solar Applications',
            'module' => 'solar_scheme',
            'description' => 'Approve or reject solar scheme applications and add admin remarks.',
            'is_system' => true,
        ],
        [
            'name' => 'two_factor:manage',
            'display_name' => 'Manage Two-Factor Authentication',
            'module' => 'security',
            'description' => 'Configure global 2FA policy, mandatory roles, and inspect user 2FA status.',
            'is_system' => true,
        ],
    ];

    /**
     * Lightweight startup guard that automatically seeds RBAC defaults and a default admin if missing.
     */
    public static function ensureSeeded(): void
    {
        if (self::$checkedThisRequest) {
            return;
        }
        self::$checkedThisRequest = true;

        try {
            if (! Schema::hasTable('roles') || ! Schema::hasTable('permissions') || ! Schema::hasTable('role_user')) {
                return;
            }

            $needsRoles = Role::query()->count() === 0;
            $needsPermissions = Permission::query()
                ->whereIn('name', array_column(self::DEFAULT_PERMISSIONS, 'name'))
                ->count() < count(self::DEFAULT_PERMISSIONS);
            $needsAdmin = ! User::query()
                ->whereHas('roles', fn ($q) => $q->where('name', 'admin'))
                ->exists();

            if ($needsRoles || $needsPermissions || $needsAdmin) {
                self::seed(syncRoleDefaults: $needsRoles || $needsPermissions);
            }
        } catch (\InvalidArgumentException $e) {
            throw $e;
        } catch (\Throwable $e) {
            // Avoid breaking artisan boot or unit test setup before migrations run
            Log::debug('RBAC bootstrap skipped: '.$e->getMessage());
        }
    }

    /**
     * Idempotent seeder for default roles, permissions, role assignments, and default admin account.
     */
    public static function seed(bool $syncRoleDefaults = true, ?callable $consoleLogger = null): void
    {
        AuditLogService::withoutAuditing(function () use ($syncRoleDefaults, $consoleLogger): void {
            self::performSeed($syncRoleDefaults, $consoleLogger);
        });
    }

    private static function performSeed(bool $syncRoleDefaults = true, ?callable $consoleLogger = null): void
    {
        $adminEmail = config('app.admin_default_email');
        $adminPhone = config('app.admin_default_phone');
        $hasAdmin = User::query()
            ->whereHas('roles', fn ($q) => $q->where('name', 'admin'))
            ->exists();
        $adminUser = $hasAdmin
            ? null
            : User::query()->where('email', $adminEmail)->first();
        $adminPassword = null;

        if (! $hasAdmin && ! $adminUser) {
            $configuredPassword = config('app.admin_default_password');
            if (! is_string($configuredPassword) || mb_strlen(trim($configuredPassword)) < 16) {
                throw new \InvalidArgumentException(
                    'Set ADMIN_DEFAULT_PASSWORD in the private environment to a value of at least 16 characters before creating the bootstrap administrator.'
                );
            }

            $adminPassword = trim($configuredPassword);
        }

        $permissionIdsByName = [];

        foreach (self::DEFAULT_PERMISSIONS as $permData) {
            $permission = Permission::query()->firstOrCreate(
                ['name' => $permData['name']],
                $permData
            );
            $permissionIdsByName[$permission->name] = $permission->id;
        }

        $adminRole = Role::query()->firstOrCreate(
            ['name' => 'admin'],
            [
                'display_name' => 'Administrator',
                'description' => 'Full administrative control over users, roles, permissions, and system metrics.',
                'is_system' => true,
            ]
        );

        $userRole = Role::query()->firstOrCreate(
            ['name' => 'user'],
            [
                'display_name' => 'Standard User',
                'description' => 'Standard job portal member with profile and dashboard access.',
                'is_system' => true,
            ]
        );

        if ($syncRoleDefaults) {
            $adminRole->permissions()->syncWithoutDetaching(array_values($permissionIdsByName));

            $standardUserPerms = [
                $permissionIdsByName['dashboard:view'],
                $permissionIdsByName['profile:read'],
                $permissionIdsByName['profile:update'],
            ];
            $userRole->permissions()->syncWithoutDetaching($standardUserPerms);
        }

        // Backfill any existing users that do not yet have any role
        $usersWithoutRoles = User::query()->doesntHave('roles')->get();
        foreach ($usersWithoutRoles as $existingUser) {
            $existingUser->roles()->syncWithoutDetaching([$userRole->id]);
        }

        if (! $hasAdmin) {
            if (! $adminUser) {
                $adminUser = User::query()->create([
                    'name' => 'System Administrator',
                    'email' => $adminEmail,
                    'phone' => $adminPhone,
                    'password' => Hash::make($adminPassword),
                    'is_active' => true,
                    'country' => 'Other',
                ]);
                $adminUser->forceFill(['email_verified_at' => now()])->save();
            } elseif (! $adminUser->hasVerifiedEmail()) {
                $adminUser->forceFill(['email_verified_at' => now()])->save();
            }

            $adminUser->roles()->syncWithoutDetaching([$adminRole->id]);

            $notice = sprintf('[RBAC Seed] Default Admin Account ready -> Email: %s', $adminEmail);

            Log::info($notice);
            if ($consoleLogger) {
                $consoleLogger($notice);
            } elseif (app()->runningInConsole()) {
                fwrite(STDOUT, $notice.PHP_EOL);
            } else {
                error_log($notice);
            }

            ActivityLog::record(
                'system.seeded',
                "Default administrator account ({$adminEmail}) initialized.",
                $adminUser->id
            );
        }
    }
}
