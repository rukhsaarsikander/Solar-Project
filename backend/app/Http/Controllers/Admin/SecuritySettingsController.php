<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SecuritySetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SecuritySettingsController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json(['data' => SecuritySetting::policy()]);
    }

    public function update(Request $request): JsonResponse
    {
        $policy = $request->validate([
            'max_login_attempts' => ['present', 'nullable', 'integer', 'between:1,100'],
            'lock_minutes' => ['required', 'integer', 'between:1,1440'],
            'password_min_length' => ['required', 'integer', 'between:8,64'],
            'password_complexity' => ['required', 'boolean'],
            'registration_closing_date' => ['present', 'nullable', 'date_format:Y-m-d'],
            'session_timeout_minutes' => ['sometimes', 'nullable', 'integer', 'between:1,1440'],
            'single_session' => ['sometimes', 'boolean'],
            'audit_logging' => ['sometimes', 'boolean'],
            'email_logging' => ['sometimes', 'boolean'],
            'password_history_count' => ['sometimes', 'integer', 'between:0,10'],
            'api_logging' => ['sometimes', 'boolean'],
            'log_retention_days' => ['sometimes', 'nullable', 'integer', 'between:30,3650'],
            'password_generator' => ['sometimes', 'boolean'],
            'captcha_type' => ['sometimes', 'in:default,flat,mini,inverse'],
            'trusted_devices_enabled' => ['sometimes', 'boolean'],
            'trusted_device_expiry_days' => ['sometimes', 'integer', 'between:1,365'],
        ]);

        SecuritySetting::updateOrCreate(['id' => 1], ['policy' => array_replace(SecuritySetting::policy(), $policy)]);

        return $this->show();
    }
}
