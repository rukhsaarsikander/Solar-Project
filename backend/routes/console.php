<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('rbac:seed', function () {
    \App\Services\RbacBootstrapService::seed(consoleLogger: fn (string $message) => $this->info($message));
    $this->info('Five-role Spatie RBAC configuration synchronized.');
})->purpose('Synchronize the five protected Spatie roles and granular permissions');

Artisan::command('rbac:inspect', function () {
    $this->line(\App\Models\Role::with('permissions:id,name')->withCount('users')->get()->map(fn ($role) => [
        'role' => $role->name,
        'users' => $role->users_count,
        'permissions' => $role->permissions->pluck('name')->all(),
    ])->toJson(JSON_PRETTY_PRINT));
})->purpose('Inspect current Spatie role assignments');

Artisan::command('security:prune-logs', function () {
    $days = \App\Models\SecuritySetting::policy()['log_retention_days'];
    if ($days === null) {
        return;
    }

    $cutoff = now()->subDays($days);
    foreach ([\App\Models\AuditLog::query(), \App\Models\LoginLog::query(),
        \App\Models\EmailLog::query()->whereIn('status', ['sent', 'failed'])] as $query) {
        $query->where('created_at', '<', $cutoff)->select('id')->chunkById(500, function ($logs) use ($query) {
            (clone $query)->whereKey($logs->modelKeys())->delete();
        });
    }
})->purpose('Prune expired security logs when retention is enabled');

Schedule::command('security:prune-logs')->daily()->withoutOverlapping();
