<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\PermissionRegistrar;

class RbacBootstrapService
{
    private static bool $checkedThisRequest = false;

    public const ROLE_PERMISSIONS = [
        'super-admin' => ['*'],
        'admin' => ['admin:dashboard', 'dashboard:view', 'users:read', 'users:create', 'users:update', 'users:delete', 'applications:read', 'applications:create', 'applications:update', 'applications:delete', 'applications:manage', 'applications:review', 'consumers:read', 'consumers:manage', 'feeder-verification:read', 'feeder-verification:review', 'ballot:read', 'ballot:import', 'ballot:preview', 'ballot:confirm', 'ballot:manage', 'installation:read', 'installation:manage', 'installation:allocate', 'district-managers:manage', 'reports:read', 'reports:export', 'cms:read', 'audit-logs:read', 'logs.view', 'logs.export', 'system-logs.view', 'system-logs.export', 'email-logs.view', 'email-logs.manage'],
        'applicant' => ['dashboard:view', 'profile:read', 'profile:update', 'applications:create-own', 'applications:submit-own', 'applications:read-own', 'application-status:read-own', 'installation:read-own', 'notifications:read-own'],
        'application-manager' => ['admin:dashboard', 'dashboard:view', 'users:read', 'applications:read', 'applications:create', 'applications:update', 'applications:manage', 'applications:review', 'consumers:read', 'feeder-verification:read', 'ballot:read', 'installation:read', 'reports:read', 'reports:export'],
        'cms-manager' => ['admin:dashboard', 'dashboard:view', 'cms:read', 'cms:create', 'cms:update', 'cms:delete', 'cms:content-manage', 'cms:banners-manage', 'cms:settings-manage', 'cms:pages'],
        'district-manager' => ['dashboard:view', 'applications:read', 'installation:read', 'installation:manage'],
    ];

    public const PERMISSIONS = [
        'dashboard' => ['dashboard:view' => 'View Dashboard', 'admin:dashboard' => 'View Admin Dashboard'],
        'profile' => ['profile:read' => 'View Own Profile', 'profile:update' => 'Update Own Profile'],
        'users' => ['users:read' => 'View Users', 'users:create' => 'Create Users', 'users:update' => 'Edit Users', 'users:delete' => 'Delete Users'],
        'applications' => ['applications:read' => 'View Applications', 'applications:create' => 'Create Applications', 'applications:update' => 'Edit Applications', 'applications:delete' => 'Delete Applications', 'applications:manage' => 'Manage Applications', 'applications:review' => 'Review Applications', 'applications:create-own' => 'Create Own Application', 'applications:submit-own' => 'Submit Own Application', 'applications:read-own' => 'View Own Application', 'application-status:read-own' => 'View Own Application Status'],
        'verification' => ['consumers:read' => 'View Consumer Verification', 'consumers:manage' => 'Manage Consumer Verification', 'feeder-verification:read' => 'View Feeder Verification', 'feeder-verification:review' => 'Manage Feeder Verification'],
        'ballot' => ['ballot:read' => 'View Ballot Results', 'ballot:import' => 'Import Ballots', 'ballot:preview' => 'Preview Ballots', 'ballot:confirm' => 'Confirm Ballots', 'ballot:manage' => 'Manage Ballots'],
        'installation' => ['installation:read' => 'View Installation Status', 'installation:manage' => 'Manage Installations', 'installation:allocate' => 'Manage District Seat Allocations', 'installation:read-own' => 'View Own Installation Status', 'district-managers:manage' => 'Assign District Managers'],
        'reports' => ['reports:read' => 'View Reports', 'reports:export' => 'Export Reports'],
        'cms' => ['cms:read' => 'View CMS', 'cms:create' => 'Create CMS Content', 'cms:update' => 'Edit CMS Content', 'cms:delete' => 'Delete CMS Content', 'cms:content-manage' => 'Manage Website Content', 'cms:banners-manage' => 'Manage Banners and Images', 'cms:settings-manage' => 'Manage Public Website Settings', 'cms:pages' => 'Manage CMS Pages'],
        'audit' => ['audit-logs:read' => 'View Audit Logs', 'logs.view' => 'View Activity and Authentication Logs', 'logs.export' => 'Export Activity and Authentication Logs', 'system-logs.view' => 'View System Logs', 'system-logs.export' => 'Export System Logs', 'email-logs.view' => 'View Email Logs', 'email-logs.manage' => 'Manage Email Verification Logs'], 'notifications' => ['notifications:read-own' => 'View Own Notifications'],
        'rbac' => ['roles:manage' => 'Manage Roles', 'permissions:manage' => 'Manage Permissions'], 'security' => ['security:manage' => 'Manage Security Settings', 'two_factor:manage' => 'Manage Two-Factor Authentication'],
        'scheme' => ['phases:manage' => 'Manage Scheme Phases'], 'reference' => ['locations:read' => 'View Locations', 'locations:manage' => 'Manage Locations', 'wapda:read' => 'View WAPDA Distribution', 'wapda:manage' => 'Manage WAPDA Distribution'],
    ];

    public static function ensureSeeded(): void
    {
        if (self::$checkedThisRequest || ! Schema::hasColumn('roles', 'guard_name')) {
            return;
        }
        self::$checkedThisRequest = true;
        try {
            $expected = collect(self::PERMISSIONS)->flatMap(fn ($items) => array_keys($items));
            if (Role::whereIn('name', array_keys(self::ROLE_PERMISSIONS))->count() !== count(self::ROLE_PERMISSIONS) || Permission::whereIn('name', $expected)->count() !== $expected->count()) {
                self::seed();
            }
        } catch (\Throwable $e) {
            Log::debug('RBAC bootstrap skipped: '.$e->getMessage());
        }
    }

    public static function seed(bool $syncRoleDefaults = true, ?callable $consoleLogger = null): void
    {
        AuditLogService::withoutAuditing(fn () => self::performSeed($syncRoleDefaults, $consoleLogger));
    }

    private static function performSeed(bool $sync, ?callable $logger): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        foreach (self::PERMISSIONS as $module => $items) {
            foreach ($items as $name => $display) {
                Permission::query()->firstOrCreate(['name' => $name, 'guard_name' => 'web'], ['display_name' => $display, 'module' => $module, 'description' => $display.'.', 'is_system' => true]);
            }
        }
        $defs = ['super-admin' => ['Super Admin', 'Full access to every available portal module and action.'], 'admin' => ['Admin', 'Operational administration without RBAC or security management.'], 'applicant' => ['Applicant', 'Access limited to own profile and applications.'], 'application-manager' => ['Application Manager', 'Application operations and reports without destructive administration.'], 'cms-manager' => ['CMS Manager', 'Public website content and settings management only.'], 'district-manager' => ['District Manager (DCO)', 'Installation operations restricted to one assigned district.']];
        foreach ($defs as $name => [$display,$description]) {
            Role::query()->firstOrCreate(['name' => $name, 'guard_name' => 'web'], ['display_name' => $display, 'description' => $description, 'is_system' => true]);
        }
        $super = Role::where('name', 'super-admin')->firstOrFail();
        $applicant = Role::where('name', 'applicant')->firstOrFail();
        if ($sync) {
            $all = Permission::all();
            foreach (self::ROLE_PERMISSIONS as $roleName => $names) {
                $role = Role::where('name', $roleName)->firstOrFail();
                $role->givePermissionTo($names === ['*'] ? $all : Permission::whereIn('name', $names)->get());
            }
        }
        $email = config('app.admin_default_email');
        $admin = User::where('email', $email)->first();
        if (! $admin) {
            $password = (string) config('app.admin_default_password');
            if (mb_strlen($password) < 16) {
                throw new \InvalidArgumentException('Set ADMIN_DEFAULT_PASSWORD to at least 16 characters.');
            }$admin = User::create(['name' => 'System Administrator', 'email' => $email, 'phone' => config('app.admin_default_phone'), 'password' => Hash::make($password), 'is_active' => true, 'country' => 'Other']);
            $admin->forceFill(['email_verified_at' => now()])->save();
        }$admin->assignRole($super);
        User::doesntHave('roles')->each(fn (User $u) => $u->assignRole($applicant));
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        if ($logger) {
            $logger("[RBAC Seed] Super Admin ready -> {$email}");
        }ActivityLog::record('system.rbac_seeded', 'Spatie RBAC synchronized.', $admin->id);
    }
}
