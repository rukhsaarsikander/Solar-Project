<?php

namespace App\Notifications;

use App\Mail\EmailVerificationMail;
use App\Services\EmailLogService;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class QueuedVerifyEmail extends VerifyEmail implements ShouldQueue
{
    use Queueable;

    /**
     * Maximum delivery attempts before moving the job to failed_jobs.
     */
    public int $tries = 3;

    /**
     * Seconds before a queued job times out.
     */
    public int $timeout = 30;

    /**
     * Drop the queued job cleanly if the user record no longer exists.
     */
    public bool $deleteWhenMissingModels = true;

    public string $trackingUuid;

    public string $emailType;

    public function __construct(?string $trackingUuid = null, string $emailType = 'signup_verification')
    {
        $this->trackingUuid = $trackingUuid ?: (string) Str::uuid();
        $this->emailType = $emailType;
    }

    /**
     * Delay in seconds between retry attempts.
     *
     * @return array<int, int>
     */
    public function backoff(): array
    {
        return [10, 60, 180];
    }

    /**
     * Skip delivery if the user has already verified their email before the job runs.
     */
    public function shouldSend(object $notifiable, string $channel): bool
    {
        $alreadyVerified = $notifiable instanceof MustVerifyEmail && $notifiable->hasVerifiedEmail();
        if ($alreadyVerified) EmailLogService::markSkipped($this->trackingUuid, 'Delivery skipped because the email address is already verified.');
        return ! $alreadyVerified;
    }

    /**
     * Build the mail representation and attach tracking correlation without leaking tokens.
     */
    public function toMail($notifiable)
    {
        $mail = parent::toMail($notifiable);

        if ($mail instanceof EmailVerificationMail) {
            $mail->trackingUuid = $this->trackingUuid;
        }

        return $mail;
    }

    /**
     * Log terminal queue delivery failures after all retry attempts are exhausted.
     */
    public function failed(Throwable $exception): void
    {
        EmailLogService::markFailed($this->trackingUuid, $exception);

        Log::error('Queued email verification notification failed.', [
            'notification' => static::class,
            'email_type' => $this->emailType,
            'exception_class' => get_class($exception),
            'message' => EmailLogService::sanitizeFailureReason($exception),
        ]);
    }
}
