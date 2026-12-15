<?php

namespace App\Providers;

use App\Mail\EmailVerificationMail;
use App\Services\RbacBootstrapService;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        VerifyEmail::createUrlUsing(function (object $notifiable): string {
            $expiresInMinutes = (int) Config::get('auth.verification.expire', 60);
            $id = $notifiable->getKey();
            $hash = sha1($notifiable->getEmailForVerification());

            $signedApiUrl = URL::temporarySignedRoute(
                'verification.verify',
                Carbon::now()->addMinutes($expiresInMinutes),
                [
                    'id' => $id,
                    'hash' => $hash,
                ]
            );

            $query = parse_url($signedApiUrl, PHP_URL_QUERY);
            $frontendBase = rtrim((string) config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:5173')), '/');

            return "{$frontendBase}/verify-email/{$id}/{$hash}" . ($query ? "?{$query}" : '');
        });

        VerifyEmail::toMailUsing(function (object $notifiable, string $url): EmailVerificationMail {
            $expiresInMinutes = (int) Config::get('auth.verification.expire', 60);

            return (new EmailVerificationMail(
                userName: (string) ($notifiable->name ?? 'Applicant'),
                verificationUrl: $url,
                expiresInMinutes: $expiresInMinutes,
            ))->to($notifiable->getEmailForVerification());
        });

        if (! app()->runningUnitTests()) {
            RbacBootstrapService::ensureSeeded();
        }
    }
}
