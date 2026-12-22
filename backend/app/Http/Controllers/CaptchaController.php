<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Mews\Captcha\Captcha;

class CaptchaController extends Controller
{
    /**
     * Generate a fresh API CAPTCHA challenge with no-store headers.
     */
    public function show(Captcha $captcha): JsonResponse
    {
        $challenge = $captcha->create(\App\Models\SecuritySetting::policy()['captcha_type'], true);

        return response()
            ->json([
                'success' => true,
                'key' => $challenge['key'],
                'img' => $challenge['img'],
                'sensitive' => $challenge['sensitive'],
            ])
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    }
}
