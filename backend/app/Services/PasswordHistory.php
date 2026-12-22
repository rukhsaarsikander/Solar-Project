<?php

namespace App\Services;

use App\Models\SecuritySetting;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class PasswordHistory
{
    public const MAX_PREVIOUS = 10;

    public static function update(User $user, array $attributes): void
    {
        if (! isset($attributes['password'])) {
            $user->update($attributes);

            return;
        }

        DB::transaction(function () use ($user, $attributes) {
            $account = User::query()->lockForUpdate()->findOrFail($user->id);
            $count = SecuritySetting::policy()['password_history_count'];
            $previous = $account->password_history ?? [];

            if ($count > 0) {
                foreach ([$account->password, ...array_slice($previous, 0, $count)] as $hash) {
                    if (Hash::check($attributes['password'], $hash)) {
                        throw ValidationException::withMessages(['password' => 'Choose a password you have not used recently.']);
                    }
                }
            }

            $account->fill($attributes);
            if ($account->isDirty('password')) {
                $account->forceFill(['password_history' => array_slice([$account->getOriginal('password'), ...$previous], 0, self::MAX_PREVIOUS)]);
            }
            $account->save();
        });

        $user->refresh();
    }
}
