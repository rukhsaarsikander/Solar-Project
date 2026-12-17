<?php

namespace App\Services;

use App\Models\TwoFactorChallenge;
use App\Models\TwoFactorRecoveryCode;
use App\Models\User;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use PragmaRX\Google2FA\Google2FA;

class TwoFactorService
{
    public const RECOVERY_CODE_COUNT = 8;

    private const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    private Google2FA $google2fa;

    public function __construct(?Google2FA $google2fa = null)
    {
        $this->google2fa = $google2fa ?? new Google2FA();
    }

    public function generateSecret(): string
    {
        return $this->google2fa->generateSecretKey(32);
    }

    public function getOtpAuthUrl(User $user, string $secret): string
    {
        $issuer = (string) config('app.name', 'Punjab Solar Scheme Portal');

        return $this->google2fa->getQRCodeUrl($issuer, (string) $user->email, $secret);
    }

    public function generateQrCodeSvg(string $otpAuthUrl): string
    {
        $renderer = new ImageRenderer(
            new RendererStyle(220, 1),
            new SvgImageBackEnd()
        );
        $writer = new Writer($renderer);

        return $writer->writeString($otpAuthUrl);
    }

    /**
     * Begin TOTP enrollment by storing an encrypted pending secret on the user.
     *
     * @return array{secret: string, otpauth_url: string, qr_code_svg: string}
     */
    public function beginEnrollment(User $user): array
    {
        $secret = $this->generateSecret();
        $user->forceFill(['two_factor_pending_secret' => $secret])->save();

        $otpAuthUrl = $this->getOtpAuthUrl($user, $secret);

        return [
            'secret' => $secret,
            'otpauth_url' => $otpAuthUrl,
            'qr_code_svg' => $this->generateQrCodeSvg($otpAuthUrl),
        ];
    }

    /**
     * Verify a 6-digit TOTP code against the given secret, preventing replay within the same timestep.
     */
    public function verifyTotpCode(User $user, string $secret, string $code, bool $updateLastUsed = true): bool
    {
        $normalized = preg_replace('/\s+/', '', trim($code));
        if (! is_string($normalized) || ! preg_match('/^\d{6}$/', $normalized)) {
            return false;
        }

        $timestamp = $this->google2fa->verifyKeyNewer(
            $secret,
            $normalized,
            $user->two_factor_last_used_timestep,
            1
        );

        if ($timestamp === false) {
            return false;
        }

        if ($updateLastUsed) {
            $user->forceFill([
                'two_factor_last_used_timestep' => (int) $timestamp,
            ])->save();
        }

        return true;
    }

    /**
     * Confirm TOTP enrollment with a valid 6-digit code, activate 2FA, and issue recovery codes.
     *
     * @return array<int, string>|null Plaintext recovery codes on success, or null if code is invalid.
     */
    public function confirmEnrollment(User $user, string $code): ?array
    {
        $pendingSecret = $user->two_factor_pending_secret;
        if (! is_string($pendingSecret) || $pendingSecret === '') {
            return null;
        }

        if (! $this->verifyTotpCode($user, $pendingSecret, $code)) {
            return null;
        }

        return DB::transaction(function () use ($user, $pendingSecret): array {
            $user->forceFill([
                'two_factor_secret' => $pendingSecret,
                'two_factor_pending_secret' => null,
                'two_factor_enabled' => true,
                'two_factor_confirmed_at' => now(),
            ])->save();

            return $this->issueRecoveryCodes($user);
        });
    }

    /**
     * Verify an active user's TOTP code during login or sensitive operations.
     */
    public function verifyActiveCode(User $user, string $code): bool
    {
        $secret = $user->two_factor_secret;
        if (! $user->two_factor_enabled || ! is_string($secret) || $secret === '') {
            return false;
        }

        return $this->verifyTotpCode($user, $secret, $code);
    }

    /**
     * Replace all existing recovery codes for the user and return the new plaintext codes once.
     *
     * @return array<int, string>
     */
    public function issueRecoveryCodes(User $user): array
    {
        return DB::transaction(function () use ($user): array {
            $user->twoFactorRecoveryCodes()->delete();

            $plaintextCodes = [];
            $alphabetLength = strlen(self::RECOVERY_ALPHABET);

            for ($i = 0; $i < self::RECOVERY_CODE_COUNT; $i++) {
                $raw = '';
                for ($j = 0; $j < 8; $j++) {
                    $raw .= self::RECOVERY_ALPHABET[random_int(0, $alphabetLength - 1)];
                }

                $formatted = substr($raw, 0, 4).'-'.substr($raw, 4, 4);
                $plaintextCodes[] = $formatted;

                TwoFactorRecoveryCode::query()->create([
                    'user_id' => $user->id,
                    'code_hash' => Hash::make($raw),
                ]);
            }

            return $plaintextCodes;
        });
    }

    /**
     * Verify and atomically consume a single-use recovery code.
     */
    public function verifyAndConsumeRecoveryCode(User $user, string $code): bool
    {
        $normalized = strtoupper((string) preg_replace('/[^A-Za-z0-9]/', '', trim($code)));
        if (strlen($normalized) !== 8) {
            return false;
        }

        $unusedCodes = $user->twoFactorRecoveryCodes()
            ->whereNull('used_at')
            ->get();

        foreach ($unusedCodes as $record) {
            if (Hash::check($normalized, $record->code_hash)) {
                $updated = TwoFactorRecoveryCode::query()
                    ->where('id', $record->id)
                    ->whereNull('used_at')
                    ->update(['used_at' => now()]);

                return $updated === 1;
            }
        }

        return false;
    }

    /**
     * Disable 2FA for a user and remove all stored secrets, recovery codes, and pending challenges.
     */
    public function disableForUser(User $user): void
    {
        DB::transaction(function () use ($user): void {
            $user->forceFill([
                'two_factor_secret' => null,
                'two_factor_pending_secret' => null,
                'two_factor_enabled' => false,
                'two_factor_confirmed_at' => null,
                'two_factor_last_used_timestep' => null,
            ])->save();

            $user->twoFactorRecoveryCodes()->delete();
            $user->twoFactorChallenges()->whereNull('consumed_at')->delete();
        });
    }

    /**
     * Create a short-lived, single-use pending 2FA challenge for login or mandatory enrollment.
     *
     * @return array{challenge_token: string, challenge: TwoFactorChallenge, expires_at: string}
     */
    public function createChallenge(User $user, string $purpose = 'login', ?Request $request = null): array
    {
        $rawToken = Str::random(64);
        $ttlMinutes = $purpose === 'setup' ? 15 : 10;

        $challenge = TwoFactorChallenge::query()->create([
            'user_id' => $user->id,
            'token_hash' => hash('sha256', $rawToken),
            'purpose' => $purpose,
            'attempts' => 0,
            'ip_address' => $request?->ip(),
            'user_agent' => $request?->userAgent() ? mb_substr((string) $request->userAgent(), 0, 500) : null,
            'expires_at' => now()->addMinutes($ttlMinutes),
        ]);

        return [
            'challenge_token' => $rawToken,
            'challenge' => $challenge,
            'expires_at' => $challenge->expires_at->toIso8601String(),
        ];
    }

    public function findChallenge(string $rawToken): ?TwoFactorChallenge
    {
        if (trim($rawToken) === '') {
            return null;
        }

        return TwoFactorChallenge::query()
            ->with('user.roles.permissions')
            ->where('token_hash', hash('sha256', $rawToken))
            ->first();
    }

    public function recordFailedChallengeAttempt(TwoFactorChallenge $challenge): void
    {
        TwoFactorChallenge::query()
            ->where('id', $challenge->id)
            ->increment('attempts');
    }

    public function consumeChallenge(TwoFactorChallenge $challenge): bool
    {
        $updated = TwoFactorChallenge::query()
            ->where('id', $challenge->id)
            ->whereNull('consumed_at')
            ->where('expires_at', '>', now())
            ->update(['consumed_at' => now()]);

        return $updated === 1;
    }
}
