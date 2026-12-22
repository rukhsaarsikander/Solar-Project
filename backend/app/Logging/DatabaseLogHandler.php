<?php
namespace App\Logging;

use App\Models\SystemLog;
use App\Services\LogRedactionService;
use Monolog\Handler\AbstractProcessingHandler;
use Monolog\Level;
use Monolog\LogRecord;

class DatabaseLogHandler extends AbstractProcessingHandler
{
    public function __construct() { parent::__construct(Level::Warning, true); }
    protected function write(LogRecord $record): void
    {
        try {
            if (! app()->bound('db') || ! \Illuminate\Support\Facades\Schema::hasTable('system_logs')) return;
            $request = app()->bound('request') ? request() : null;
            $exception = $record->context['exception'] ?? null;
            SystemLog::query()->create([
                'severity' => strtolower($record->level->getName()),
                'module' => $record->channel ?: ($record->context['module'] ?? 'application'),
                'message' => LogRedactionService::text($record->message),
                'request_method' => $request?->method(), 'endpoint' => $request?->path(),
                'error_code' => isset($record->context['error_code']) ? (string) $record->context['error_code'] : null,
                'correlation_id' => $request?->attributes->get('correlation_id'),
                'exception_class' => $exception ? $exception::class : ($record->context['exception_class'] ?? null),
                'exception_message' => $exception ? LogRedactionService::text($exception->getMessage()) : null,
                'stack_trace' => $exception ? LogRedactionService::text($exception->getTraceAsString(), 50000) : null,
                'context' => LogRedactionService::values(array_diff_key($record->context, ['exception'=>true])),
                'user_id' => $request?->user()?->id, 'ip_address' => $request?->ip(),
                'user_agent' => $request?->userAgent() ? mb_substr($request->userAgent(),0,1000) : null, 'created_at' => now(),
            ]);
        } catch (\Throwable) { /* Logging must never break the primary request. */ }
    }
}
