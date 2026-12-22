<?php

namespace App\Services;

use App\Models\SecuritySetting;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class SecuritySession
{
    public static function issue(Request $request, User $user): string
    {
        $single = SecuritySetting::policy()['single_session'];
        $token = DB::transaction(function () use ($user, $single) {
            $account = User::query()->lockForUpdate()->findOrFail($user->id);
            if ($single) {
                $account->tokens()->delete();
            }

            return $account->createToken('auth-token');
        });

        if ($request->hasSession()) {
            Auth::guard('web')->login($user);
            $request->session()->regenerate();
            $request->session()->put('security_token_id', $token->accessToken->id);
            $request->session()->put('security_last_activity', now()->timestamp);
        }

        return $token->plainTextToken;
    }
}
