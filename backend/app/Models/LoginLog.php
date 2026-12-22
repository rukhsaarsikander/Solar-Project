<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoginLog extends Model
{
    public $timestamps = false;

    public const ACTION_LOGIN = 'login';

    public const ACTION_ADMIN_LOGIN = 'admin_login';

    public const ACTION_FAILED_LOGIN = 'failed_login';

    public const ACTION_LOGOUT = 'logout';

    public const ACTION_ADMIN_LOGOUT = 'admin_logout';

    public const ACTION_EMAIL_VERIFIED = 'email_verified';
    public const ACTION_TWO_FACTOR_CHALLENGE = 'two_factor_challenge';
    public const ACTION_TWO_FACTOR_FAILED = 'two_factor_failed';
    public const ACTION_AUTH_THROTTLED = 'auth_throttled';
    public const ACTION_TRUSTED_DEVICE = 'trusted_device';

    public const ACTIONS = [
        self::ACTION_LOGIN,
        self::ACTION_ADMIN_LOGIN,
        self::ACTION_FAILED_LOGIN,
        self::ACTION_LOGOUT,
        self::ACTION_ADMIN_LOGOUT,
        self::ACTION_EMAIL_VERIFIED,
        self::ACTION_TWO_FACTOR_CHALLENGE,
        self::ACTION_TWO_FACTOR_FAILED,
        self::ACTION_AUTH_THROTTLED,
        self::ACTION_TRUSTED_DEVICE,
    ];

    public const STATUSES = ['success', 'failed', 'pending'];

    protected $fillable = [
        'user_id',
        'email',
        'user_name',
        'user_role',
        'action',
        'status',
        'failure_reason',
        'ip_address',
        'user_agent',
        'browser_summary',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
