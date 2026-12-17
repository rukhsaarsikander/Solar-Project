<?php

namespace App\Models;

use App\Mail\EmailVerificationMail;
use App\Notifications\QueuedVerifyEmail;
use App\Services\EmailLogService;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Laravel\Sanctum\HasApiTokens;
use Throwable;

class User extends Authenticatable implements MustVerifyEmail
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'phone',
        'password',
        'is_active',
        'last_login_at',
        'country',
        'province_id',
        'division_id',
        'district_id',
        'tehsil_id',
        'current_address',
        'permanent_address',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'two_factor_secret',
        'two_factor_pending_secret',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'last_login_at' => 'datetime',
            'two_factor_secret' => 'encrypted',
            'two_factor_pending_secret' => 'encrypted',
            'two_factor_enabled' => 'boolean',
            'two_factor_confirmed_at' => 'datetime',
            'two_factor_last_used_timestep' => 'integer',
        ];
    }

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'role_user');
    }

    public function activityLogs(): HasMany
    {
        return $this->hasMany(ActivityLog::class);
    }

    public function twoFactorRecoveryCodes(): HasMany
    {
        return $this->hasMany(TwoFactorRecoveryCode::class);
    }

    public function twoFactorChallenges(): HasMany
    {
        return $this->hasMany(TwoFactorChallenge::class);
    }

    public function province(): BelongsTo
    {
        return $this->belongsTo(Province::class, 'province_id', 'id');
    }

    public function division(): BelongsTo
    {
        return $this->belongsTo(Division::class, 'division_id', 'id');
    }

    public function district(): BelongsTo
    {
        return $this->belongsTo(District::class, 'district_id', 'Id');
    }

    public function tehsil(): BelongsTo
    {
        return $this->belongsTo(Tehsil::class, 'tehsil_id', 'id');
    }

    public function hasRole(string $roleName): bool
    {
        $this->loadMissing('roles');

        return $this->roles->contains('name', $roleName);
    }

    public function hasAnyRole(array $roleNames): bool
    {
        $this->loadMissing('roles');

        return $this->roles->whereIn('name', $roleNames)->isNotEmpty();
    }

    public function getAllPermissions(): Collection
    {
        $this->loadMissing('roles.permissions');

        return $this->roles
            ->flatMap(fn (Role $role) => $role->permissions)
            ->unique('id')
            ->values();
    }

    public function hasPermission(string $permissionName): bool
    {
        return $this->getAllPermissions()->contains('name', $permissionName);
    }

    public function isAdmin(): bool
    {
        return $this->hasRole('admin') || $this->hasPermission('admin:dashboard');
    }

    public function requiresTwoFactor(): bool
    {
        if (! TwoFactorSetting::isGlobalEnabled()) {
            return false;
        }

        $this->loadMissing('roles');

        return $this->roles->contains('two_factor_required', true);
    }

    public function mustVerifyTwoFactorAtLogin(): bool
    {
        if (! TwoFactorSetting::isGlobalEnabled()) {
            return false;
        }

        return $this->requiresTwoFactor() || (bool) $this->two_factor_enabled;
    }

    /**
     * Dispatch the email verification notification through the application queue.
     */
    public function sendEmailVerificationNotification(string $emailType = 'signup_verification'): void
    {
        $trackingUuid = (string) Str::uuid();

        EmailLogService::recordQueued(
            recipientEmail: (string) $this->email,
            emailType: $emailType,
            userId: $this->id,
            mailableClass: EmailVerificationMail::class,
            subject: 'Verify your Punjab Solar Scheme Portal email address',
            trackingUuid: $trackingUuid,
        );

        try {
            $this->notify(new QueuedVerifyEmail($trackingUuid, $emailType));
        } catch (Throwable $e) {
            EmailLogService::markFailed($trackingUuid, $e);
            throw $e;
        }
    }

    /**
     * Build a consistent API representation including roles, flattened permissions, and location names.
     */
    public function toAuthPayload(): array
    {
        $this->loadMissing(['roles.permissions', 'province', 'division', 'district', 'tehsil']);

        $permissions = $this->getAllPermissions()->pluck('name')->values()->all();

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'email_verified' => $this->hasVerifiedEmail(),
            'email_verified_at' => $this->email_verified_at?->toIso8601String(),
            'phone' => $this->phone,
            'is_active' => $this->is_active,
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'country' => $this->country,
            'province_id' => $this->province_id,
            'division_id' => $this->division_id,
            'district_id' => $this->district_id,
            'tehsil_id' => $this->tehsil_id,
            'current_address' => $this->current_address,
            'permanent_address' => $this->permanent_address,
            'location_names' => [
                'province' => $this->province?->name,
                'province_ur' => $this->province?->urdu_name ?: null,
                'division' => $this->division?->name,
                'division_ur' => $this->division?->urdu_name ?: null,
                'district' => $this->district?->district_name,
                'district_ur' => $this->district?->urdu_name ?: null,
                'tehsil' => $this->tehsil?->name,
                'tehsil_ur' => $this->tehsil?->urdu_name ?: null,
            ],
            'roles' => $this->roles->map(fn (Role $role) => [
                'id' => $role->id,
                'name' => $role->name,
                'display_name' => $role->display_name,
                'is_system' => $role->is_system,
                'two_factor_required' => (bool) $role->two_factor_required,
            ])->values()->all(),
            'role_names' => $this->roles->pluck('name')->values()->all(),
            'permissions' => $permissions,
            'is_admin' => $this->isAdmin(),
            'two_factor_enabled' => (bool) $this->two_factor_enabled,
            'two_factor_required' => $this->requiresTwoFactor(),
            'two_factor_global_enabled' => TwoFactorSetting::isGlobalEnabled(),
            'two_factor_confirmed_at' => $this->two_factor_confirmed_at?->toIso8601String(),
        ];
    }
}
