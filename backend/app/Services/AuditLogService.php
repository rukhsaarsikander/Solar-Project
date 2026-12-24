<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\CmsAnnouncement;
use App\Models\CmsFaq;
use App\Models\CmsPage;
use App\Models\CmsPageSection;
use App\Models\Permission;
use App\Models\Role;
use App\Models\SchemePhase;
use App\Models\SolarApplication;
use App\Models\User;
use App\Models\WebsiteSetting;
use App\Models\DistrictSeatAllocation;
use App\Models\DistrictManagerAssignment;
use App\Models\SolarInstallation;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;
use Throwable;

class AuditLogService
{
    private static bool $disabled = false;

    public const EXCLUDED_ATTRIBUTES = [
        'password',
        'password_history',
        'password_confirmation',
        'current_password',
        'remember_token',
        'token',
        'access_token',
        'refresh_token',
        'secret',
        'api_key',
        'otp',
        'last_login_at',
        'email_verified_at',
        'created_at',
        'updated_at',
    ];

    private const MODULE_MAP = [
        User::class => 'users',
        SchemePhase::class => 'scheme_phases',
        SolarApplication::class => 'applications',
        CmsPage::class => 'cms_pages',
        CmsPageSection::class => 'cms_sections',
        CmsFaq::class => 'cms_faqs',
        CmsAnnouncement::class => 'cms_announcements',
        WebsiteSetting::class => 'website_settings',
        Role::class => 'roles',
        Permission::class => 'permissions',
        DistrictSeatAllocation::class => 'installations',
        DistrictManagerAssignment::class => 'installations',
        SolarInstallation::class => 'installations',
    ];

    public static function withoutAuditing(callable $callback): mixed
    {
        $previous = self::$disabled;
        self::$disabled = true;

        try {
            return $callback();
        } finally {
            self::$disabled = $previous;
        }
    }

    public static function isDisabled(): bool
    {
        return self::$disabled;
    }

    public static function moduleFor(Model|string $subject): string
    {
        $class = $subject instanceof Model ? $subject::class : $subject;

        return self::MODULE_MAP[$class] ?? 'system';
    }

    public static function recordModelEvent(
        Model $model,
        string $action,
        ?array $oldValues,
        ?array $newValues,
        ?string $description = null,
        ?User $explicitActor = null,
    ): ?AuditLog {
        if (self::$disabled) {
            return null;
        }

        $sanitizedOld = $oldValues !== null ? self::sanitizeValues($oldValues) : null;
        $sanitizedNew = $newValues !== null ? self::sanitizeValues($newValues) : null;

        if ($action === 'updated' && empty($sanitizedOld) && empty($sanitizedNew)) {
            return null;
        }

        return self::writeEntry(
            action: $action,
            module: self::moduleFor($model),
            subjectType: $model::class,
            subjectId: is_numeric($model->getKey()) ? (int) $model->getKey() : null,
            oldValues: $sanitizedOld,
            newValues: $sanitizedNew,
            description: $description,
            explicitActor: $explicitActor,
        );
    }

    public static function recordCustom(
        string $action,
        string $module,
        Model|string $subject,
        ?int $subjectId,
        ?array $oldValues,
        ?array $newValues,
        ?string $description = null,
        ?User $explicitActor = null,
        string $status = 'success',
        ?array $metadata = null,
    ): ?AuditLog {
        if (self::$disabled) {
            return null;
        }

        return self::writeEntry(
            action: $action,
            module: $module,
            subjectType: $subject instanceof Model ? $subject::class : $subject,
            subjectId: $subjectId,
            oldValues: $oldValues !== null ? self::sanitizeValues($oldValues) : null,
            newValues: $newValues !== null ? self::sanitizeValues($newValues) : null,
            description: $description,
            explicitActor: $explicitActor,
            status: $status,
            metadata: $metadata,
        );
    }

    public static function sanitizeValues(array $values): array
    {
        $clean = [];
        $excludedLookup = array_flip(self::EXCLUDED_ATTRIBUTES);

        foreach ($values as $key => $value) {
            $normalizedKey = strtolower((string) $key);
            if (isset($excludedLookup[$normalizedKey])) {
                continue;
            }

            if (is_array($value)) {
                $clean[$key] = self::sanitizeValues($value);
                continue;
            }

            $clean[$key] = $value;
        }

        return $clean;
    }

    private static function writeEntry(
        string $action,
        string $module,
        string $subjectType,
        ?int $subjectId,
        ?array $oldValues,
        ?array $newValues,
        ?string $description,
        ?User $explicitActor,
        string $status = 'success',
        ?array $metadata = null,
    ): ?AuditLog {
        try {
            $setting = $module === 'api_requests' ? 'api_logging' : 'audit_logging';
            if (! \App\Models\SecuritySetting::policy()[$setting]) {
                return null;
            }

            $req = app()->bound('request') ? request() : null;
            $actor = $explicitActor ?? Auth::user() ?? $req?->user();
            $actorRole = null;

            if ($actor instanceof User) {
                $actorRole = $actor->roles()->pluck('name')->filter()->implode(', ') ?: 'user';
            }

            return AuditLog::query()->create([
                'actor_user_id' => $actor?->id,
                'actor_name' => $actor?->name,
                'actor_email' => $actor?->email,
                'actor_role' => $actorRole,
                'action' => $action,
                'module' => $module,
                'subject_type' => $subjectType,
                'subject_id' => $subjectId,
                'description' => $description ? mb_substr(trim($description), 0, 500) : null,
                'status' => in_array($status, ['success','failed'], true) ? $status : 'success',
                'old_values' => empty($oldValues) ? null : $oldValues,
                'new_values' => empty($newValues) ? null : $newValues,
                'metadata' => empty($metadata) ? null : self::sanitizeValues($metadata),
                'correlation_id' => $req?->attributes->get('correlation_id'),
                'ip_address' => $module === 'api_requests' ? null : $req?->ip(),
                'user_agent' => $module !== 'api_requests' && $req?->userAgent() ? mb_substr((string) $req->userAgent(), 0, 1000) : null,
                'created_at' => now(),
            ]);
        } catch (Throwable $e) {
            report($e);

            return null;
        }
    }
}
