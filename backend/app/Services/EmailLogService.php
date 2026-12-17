<?php

namespace App\Services;

use App\Models\EmailLog;
use Illuminate\Support\Str;
use Throwable;

class EmailLogService
{
    /**
     * Create an initial queued email log entry.
     */
    public static function recordQueued(
        string $recipientEmail,
        string $emailType,
        ?int $userId = null,
        ?string $mailableClass = null,
        ?string $subject = null,
        ?string $trackingUuid = null,
    ): ?EmailLog {
        try {
            return EmailLog::query()->create([
                'user_id' => $userId,
                'recipient_email' => $recipientEmail,
                'email_type' => $emailType,
                'mailable_class' => $mailableClass,
                'subject' => self::truncateText($subject, 255),
                'status' => EmailLog::STATUS_QUEUED,
                'attempts' => 0,
                'tracking_uuid' => $trackingUuid ?: (string) Str::uuid(),
                'queued_at' => now(),
            ]);
        } catch (Throwable $e) {
            report($e);

            return null;
        }
    }

    /**
     * Attach the underlying queue job ID to an existing queued email log.
     */
    public static function attachQueueJobId(string $trackingUuid, string|int|null $jobId): void
    {
        if ($jobId === null || $jobId === '') {
            return;
        }

        try {
            EmailLog::query()
                ->where('tracking_uuid', $trackingUuid)
                ->update([
                    'queue_job_id' => (string) $jobId,
                    'updated_at' => now(),
                ]);
        } catch (Throwable $e) {
            report($e);
        }
    }

    /**
     * Increment the delivery attempt counter without creating duplicate log rows.
     */
    public static function incrementAttempts(string $trackingUuid): void
    {
        try {
            EmailLog::query()
                ->where('tracking_uuid', $trackingUuid)
                ->increment('attempts', 1, ['updated_at' => now()]);
        } catch (Throwable $e) {
            report($e);
        }
    }

    /**
     * Mark an email log as successfully sent.
     */
    public static function markSent(string $trackingUuid, ?string $subject = null): void
    {
        try {
            $updates = [
                'status' => EmailLog::STATUS_SENT,
                'sent_at' => now(),
                'failed_at' => null,
                'failure_reason' => null,
                'updated_at' => now(),
            ];

            if ($subject !== null && $subject !== '') {
                $updates['subject'] = self::truncateText($subject, 255);
            }

            EmailLog::query()
                ->where('tracking_uuid', $trackingUuid)
                ->update($updates);
        } catch (Throwable $e) {
            report($e);
        }
    }

    /**
     * Record a delivery attempt failure, optionally marking the log terminally failed.
     */
    public static function markAttemptFailed(string $trackingUuid, Throwable|string $reason, bool $isTerminal = false): void
    {
        try {
            $sanitized = self::sanitizeFailureReason($reason);

            $updates = [
                'failure_reason' => $sanitized,
                'updated_at' => now(),
            ];

            if ($isTerminal) {
                $updates['status'] = EmailLog::STATUS_FAILED;
                $updates['failed_at'] = now();
            }

            EmailLog::query()
                ->where('tracking_uuid', $trackingUuid)
                ->update($updates);
        } catch (Throwable $e) {
            report($e);
        }
    }

    /**
     * Mark an email log as failed.
     */
    public static function markFailed(string $trackingUuid, Throwable|string $reason): void
    {
        self::markAttemptFailed($trackingUuid, $reason, isTerminal: true);
    }

    /**
     * Record a non-queued email log entry directly (e.g., fallback MessageSent capture).
     */
    public static function recordDirectSent(
        string $recipientEmail,
        string $emailType = 'application_email',
        ?int $userId = null,
        ?string $mailableClass = null,
        ?string $subject = null,
    ): ?EmailLog {
        try {
            $now = now();

            return EmailLog::query()->create([
                'user_id' => $userId,
                'recipient_email' => $recipientEmail,
                'email_type' => $emailType,
                'mailable_class' => $mailableClass,
                'subject' => self::truncateText($subject, 255),
                'status' => EmailLog::STATUS_SENT,
                'attempts' => 1,
                'tracking_uuid' => (string) Str::uuid(),
                'queued_at' => $now,
                'sent_at' => $now,
            ]);
        } catch (Throwable $e) {
            report($e);

            return null;
        }
    }

    /**
     * Remove tokens, URLs with query strings, and credentials from failure messages.
     */
    public static function sanitizeFailureReason(Throwable|string $reason): string
    {
        $message = $reason instanceof Throwable ? $reason->getMessage() : $reason;
        $message = trim((string) preg_replace('/https?:\/\/\S+/i', '[URL_REDACTED]', $message));
        $message = trim((string) preg_replace('/\/\/[^@\s]+@/', '//[CREDENTIALS_REDACTED]@', $message));

        if ($message === '' && $reason instanceof Throwable) {
            $message = get_class($reason);
        }

        return self::truncateText($message ?: 'Email delivery failed.', 500) ?? 'Email delivery failed.';
    }

    private static function truncateText(?string $value, int $maxLength): ?string
    {
        if ($value === null) {
            return null;
        }

        $trimmed = trim($value);
        if ($trimmed === '') {
            return null;
        }

        return mb_strlen($trimmed) > $maxLength
            ? mb_substr($trimmed, 0, $maxLength - 3).'...'
            : $trimmed;
    }
}
