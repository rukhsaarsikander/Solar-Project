<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\Rules\Password;

class SecuritySetting extends Model
{
    protected $fillable = ['id', 'policy'];

    protected function casts(): array
    {
        return ['policy' => 'array'];
    }

    public static function defaults(): array
    {
        return [
            'max_login_attempts' => null,
            'lock_minutes' => 15,
            'password_min_length' => 8,
            'password_complexity' => false,
            'registration_closing_date' => null,
            'session_timeout_minutes' => null,
            'single_session' => false,
            'audit_logging' => true,
            'email_logging' => true,
            'password_history_count' => 0,
            'api_logging' => false,
            'log_retention_days' => null,
            'password_generator' => false,
            'captcha_type' => 'default',
            'trusted_devices_enabled' => true,
            'trusted_device_expiry_days' => 30,
        ];
    }

    public static function policy(): array
    {
        return array_replace(self::defaults(), self::find(1)?->policy ?? []);
    }

    public static function passwordRule(): Password
    {
        $policy = self::policy();
        $rule = Password::min($policy['password_min_length']);

        return $policy['password_complexity'] ? $rule->mixedCase()->numbers()->symbols() : $rule;
    }
}
