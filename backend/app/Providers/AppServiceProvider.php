<?php

namespace App\Providers;

use App\Mail\EmailVerificationMail;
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
use App\Notifications\QueuedVerifyEmail;
use App\Observers\AuditableObserver;
use App\Services\EmailLogService;
use App\Services\RbacBootstrapService;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Mail\Events\MessageSent;
use Illuminate\Notifications\Events\NotificationFailed;
use Illuminate\Notifications\Events\NotificationSending;
use Illuminate\Notifications\Events\NotificationSent;
use Illuminate\Notifications\SendQueuedNotifications;
use Illuminate\Queue\Events\JobQueued;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Throwable;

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
        Gate::before(fn (User $user) => $user->hasRole('super-admin') ? true : null);
        \Laravel\Sanctum\Sanctum::authenticateAccessTokensUsing(function ($token, bool $valid): bool {
            if (! $valid) {
                return false;
            }

            $policy = \App\Models\SecuritySetting::policy();
            $lastUsed = $token->last_used_at ?? $token->created_at;

            return ($policy['session_timeout_minutes'] === null
                || $lastUsed->gt(now()->subMinutes($policy['session_timeout_minutes'])))
                && (! $policy['single_session'] || $token->tokenable?->tokens()->latest('id')->value('id') === $token->id);
        });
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

            return "{$frontendBase}/verify-email/{$id}/{$hash}".($query ? "?{$query}" : '');
        });

        VerifyEmail::toMailUsing(function (object $notifiable, string $url): EmailVerificationMail {
            $expiresInMinutes = (int) Config::get('auth.verification.expire', 60);

            return (new EmailVerificationMail(
                userName: (string) ($notifiable->name ?? 'Applicant'),
                verificationUrl: $url,
                expiresInMinutes: $expiresInMinutes,
            ))->to($notifiable->getEmailForVerification());
        });

        $this->registerAuditObservers();
        $this->registerEmailLogListeners();

        if (! app()->runningUnitTests()) {
            RbacBootstrapService::ensureSeeded();
        }
    }

    private function registerAuditObservers(): void
    {
        $auditableModels = [
            User::class,
            SchemePhase::class,
            SolarApplication::class,
            CmsPage::class,
            CmsPageSection::class,
            CmsFaq::class,
            CmsAnnouncement::class,
            WebsiteSetting::class,
            Role::class,
            Permission::class,
        ];

        foreach ($auditableModels as $modelClass) {
            $modelClass::observe(AuditableObserver::class);
        }
    }

    private function registerEmailLogListeners(): void
    {
        Event::listen(JobQueued::class, function (JobQueued $event): void {
            if (! $event->job instanceof SendQueuedNotifications) {
                return;
            }

            if ($event->job->notification instanceof QueuedVerifyEmail) {
                EmailLogService::attachQueueJobId($event->job->notification->trackingUuid, $event->id);
            }
        });

        Event::listen(NotificationSending::class, function (NotificationSending $event): void {
            if ($event->channel !== 'mail' || ! $event->notification instanceof QueuedVerifyEmail) {
                return;
            }

            EmailLogService::incrementAttempts($event->notification->trackingUuid);
        });

        Event::listen(NotificationSent::class, function (NotificationSent $event): void {
            if ($event->channel !== 'mail' || ! $event->notification instanceof QueuedVerifyEmail) {
                return;
            }

            // NotificationSent means the configured mail transport accepted the message;
            // it does not assert inbox delivery.
            EmailLogService::markSent($event->notification->trackingUuid, providerResponse: $event->response);
        });

        Event::listen(NotificationFailed::class, function (NotificationFailed $event): void {
            if ($event->channel !== 'mail' || ! $event->notification instanceof QueuedVerifyEmail) {
                return;
            }

            $exception = $event->data['exception'] ?? 'Email notification delivery failed.';
            $reason = $exception instanceof Throwable ? $exception : (string) $exception;

            EmailLogService::markAttemptFailed(
                $event->notification->trackingUuid,
                $reason,
                isTerminal: config('queue.default') === 'sync',
            );
        });

        Event::listen(MessageSent::class, function (MessageSent $event): void {
            if (! empty($event->data['trackingUuid'])) {
                return;
            }

            $toAddresses = $event->message->getTo();
            $recipient = ! empty($toAddresses) ? $toAddresses[0]->getAddress() : null;
            if (! $recipient) {
                return;
            }

            $userId = User::query()->where('email', $recipient)->value('id');

            EmailLogService::recordDirectSent(
                recipientEmail: $recipient,
                emailType: 'application_email',
                userId: $userId,
                subject: $event->message->getSubject(),
            );
        });
    }
}
