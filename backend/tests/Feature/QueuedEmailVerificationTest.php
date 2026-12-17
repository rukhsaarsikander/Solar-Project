<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use App\Notifications\QueuedVerifyEmail;
use App\Services\RbacBootstrapService;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Symfony\Component\Mime\Email;
use Tests\TestCase;

class QueuedEmailVerificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        RbacBootstrapService::seed(syncRoleDefaults: true);
        Mail::mailer('array')->getSymfonyTransport()->flush();
    }

    private function createTestCaptchaChallenge(string $answer = 'que99'): array
    {
        $key = Crypt::encrypt(Hash::make(strtolower($answer)));
        Cache::put('captcha_'.md5($key), strtolower($answer), 300);

        return [
            'captcha' => $answer,
            'captcha_key' => $key,
        ];
    }

    /**
     * @return \Illuminate\Support\Collection<int, \Symfony\Component\Mailer\SentMessage>
     */
    private function sentArrayMessages()
    {
        return Mail::mailer('array')->getSymfonyTransport()->messages();
    }

    public function test_queued_verify_email_notification_implements_should_queue(): void
    {
        $notification = new QueuedVerifyEmail();

        $this->assertInstanceOf(ShouldQueue::class, $notification);
        $this->assertInstanceOf(VerifyEmail::class, $notification);
        $this->assertSame(3, $notification->tries);
        $this->assertSame([10, 60, 180], $notification->backoff());
    }

    public function test_registration_queues_verification_email_without_sending_synchronously(): void
    {
        config(['queue.default' => 'database']);

        $challenge = $this->createTestCaptchaChallenge('reg11');

        $response = $this->postJson('/api/register', array_merge([
            'name' => 'Queued Applicant',
            'email' => 'queued.applicant@example.com',
            'phone' => '03005556677',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'country' => 'Other',
        ], $challenge));

        $response->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('requires_verification', true)
            ->assertJsonPath('verification_email_queued', true)
            ->assertJsonPath('verification_email_sent', false);

        $this->assertStringContainsString('queued', strtolower((string) $response->json('message')));

        // Verification email must not be sent synchronously during registration.
        $this->assertCount(0, $this->sentArrayMessages());

        // Exactly one queued verification job must be persisted in the jobs table (no duplicate notifications).
        $this->assertSame(1, DB::table('jobs')->count());
        $job = DB::table('jobs')->first();
        $this->assertNotNull($job);
        $this->assertStringContainsString('QueuedVerifyEmail', (string) $job->payload);

        // Processing the queued job sends the verification email with a valid signed URL.
        $this->artisan('queue:work', [
            'connection' => 'database',
            '--once' => true,
        ])->assertExitCode(0);

        $this->assertSame(0, DB::table('jobs')->count());
        $messages = $this->sentArrayMessages();
        $this->assertCount(1, $messages);

        /** @var Email $mimeMessage */
        $mimeMessage = $messages->first()->getOriginalMessage();
        $this->assertSame('queued.applicant@example.com', $mimeMessage->getTo()[0]->getAddress());
        $this->assertSame('Punjab Solar Scheme Portal', $mimeMessage->getFrom()[0]->getName());
        $this->assertSame('Verify your Punjab Solar Scheme Portal email address', $mimeMessage->getSubject());

        $htmlBody = (string) $mimeMessage->getHtmlBody();
        $this->assertMatchesRegularExpression('#href="([^"]+/verify-email/[^"]+)"#', $htmlBody);
        preg_match('#href="([^"]+/verify-email/[^"]+)"#', $htmlBody, $matches);
        $verificationUrl = html_entity_decode($matches[1]);

        $parsed = parse_url($verificationUrl);
        $pathParts = explode('/', trim((string) ($parsed['path'] ?? ''), '/'));
        $id = $pathParts[1] ?? '';
        $hash = $pathParts[2] ?? '';
        $query = $parsed['query'] ?? '';

        $this->getJson("/api/email/verify/{$id}/{$hash}?{$query}")
            ->assertOk()
            ->assertJsonPath('success', true);

        $user = User::query()->where('email', 'queued.applicant@example.com')->firstOrFail();
        $this->assertTrue($user->hasVerifiedEmail());
    }

    public function test_resend_verification_queues_job_and_skips_already_verified_users(): void
    {
        config(['queue.default' => 'database']);

        $user = User::query()->create([
            'name' => 'Resend Applicant',
            'email' => 'resend.applicant@example.com',
            'phone' => '03007778899',
            'password' => 'Password123!',
            'is_active' => true,
            'country' => 'Other',
        ]);
        $user->roles()->attach(Role::query()->where('name', 'user')->value('id'));

        $resendResponse = $this->postJson('/api/email/verification-notification', [
            'email' => 'resend.applicant@example.com',
        ]);

        $resendResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('verification_email_queued', true)
            ->assertJsonPath('verification_email_sent', false);

        $this->assertStringContainsString('queued', strtolower((string) $resendResponse->json('message')));

        $this->assertCount(0, $this->sentArrayMessages());
        $this->assertSame(1, DB::table('jobs')->count());
        $this->assertStringContainsString('QueuedVerifyEmail', (string) DB::table('jobs')->value('payload'));

        $this->artisan('queue:work', [
            'connection' => 'database',
            '--once' => true,
        ])->assertExitCode(0);

        $messages = $this->sentArrayMessages();
        $this->assertCount(1, $messages);
        $this->assertSame(
            'resend.applicant@example.com',
            $messages->first()->getOriginalMessage()->getTo()[0]->getAddress()
        );
        $this->assertSame(0, DB::table('jobs')->count());

        // Already-verified users must not enqueue another verification job.
        $user->markEmailAsVerified();

        $this->postJson('/api/email/verification-notification', [
            'email' => 'resend.applicant@example.com',
        ])->assertOk()
            ->assertJsonPath('already_verified', true);

        $this->assertSame(0, DB::table('jobs')->count());
    }

    public function test_failed_verification_job_is_logged_recorded_and_can_be_retried(): void
    {
        config(['queue.default' => 'database']);
        Log::spy();

        $user = User::query()->create([
            'name' => 'Retry Applicant',
            'email' => 'retry.applicant@example.com',
            'phone' => '03008889900',
            'password' => 'Password123!',
            'is_active' => true,
            'country' => 'Other',
        ]);
        $user->roles()->attach(Role::query()->where('name', 'user')->value('id'));

        $user->sendEmailVerificationNotification();
        $this->assertSame(1, DB::table('jobs')->count());

        $originalToMailCallback = VerifyEmail::$toMailCallback;

        try {
            VerifyEmail::toMailUsing(function (): never {
                throw new RuntimeException('Simulated mail transport failure.');
            });

            // Exhaust all 3 configured attempts before expecting the job in failed_jobs.
            for ($attempt = 1; $attempt <= 3; $attempt++) {
                DB::table('jobs')->update(['available_at' => now()->subSecond()->timestamp]);
                $this->artisan('queue:work', [
                    'connection' => 'database',
                    '--once' => true,
                ])->assertExitCode(0);
            }
        } finally {
            VerifyEmail::$toMailCallback = $originalToMailCallback;
        }

        $this->assertSame(0, DB::table('jobs')->count());
        $this->assertSame(1, DB::table('failed_jobs')->count());
        Log::shouldHaveReceived('error')->atLeast()->once();

        // Retrying failed jobs puts the verification job back into the jobs table and delivers on worker run.
        $this->artisan('queue:retry', ['id' => ['all']])->assertExitCode(0);

        $this->assertSame(0, DB::table('failed_jobs')->count());
        $this->assertSame(1, DB::table('jobs')->count());

        $this->artisan('queue:work', [
            'connection' => 'database',
            '--once' => true,
        ])->assertExitCode(0);

        $this->assertSame(0, DB::table('jobs')->count());
        $messages = $this->sentArrayMessages();
        $this->assertCount(1, $messages);
        $this->assertSame(
            'retry.applicant@example.com',
            $messages->first()->getOriginalMessage()->getTo()[0]->getAddress()
        );
    }

    public function test_registration_and_resend_handle_queue_dispatch_failures_gracefully(): void
    {
        config([
            'queue.default' => 'database',
            'queue.connections.database.table' => 'missing_jobs_table',
        ]);

        $challenge = $this->createTestCaptchaChallenge('err44');

        $registerResponse = $this->postJson('/api/register', array_merge([
            'name' => 'Queue Failure User',
            'email' => 'queue.failure@example.com',
            'phone' => '03009990011',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'country' => 'Other',
        ], $challenge));

        $registerResponse->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('requires_verification', true)
            ->assertJsonPath('verification_email_queued', false)
            ->assertJsonPath('verification_email_sent', false);

        $this->assertDatabaseHas('users', ['email' => 'queue.failure@example.com']);

        $resendResponse = $this->postJson('/api/email/verification-notification', [
            'email' => 'queue.failure@example.com',
        ]);

        $resendResponse->assertStatus(503)
            ->assertJsonPath('success', false)
            ->assertJsonPath('verification_email_queued', false)
            ->assertJsonPath('verification_email_sent', false);
    }
}
