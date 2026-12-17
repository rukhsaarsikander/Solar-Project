<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\EmailLog;
use App\Models\LoginLog;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class AdminLogController extends Controller
{
    public function emailLogs(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'email_type' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'string', Rule::in(EmailLog::STATUSES)],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $perPage = (int) ($validated['per_page'] ?? 15);
        $search = trim((string) ($validated['search'] ?? ''));
        $emailType = trim((string) ($validated['email_type'] ?? ''));
        $status = trim((string) ($validated['status'] ?? ''));

        $query = EmailLog::query()
            ->with('user:id,name,email')
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search): void {
                $q->where('recipient_email', 'like', "%{$search}%")
                    ->orWhere('subject', 'like', "%{$search}%")
                    ->orWhere('failure_reason', 'like', "%{$search}%");
            });
        }

        if ($emailType !== '') {
            $query->where('email_type', $emailType);
        }

        if ($status !== '') {
            $query->where('status', $status);
        }

        if (! empty($validated['date_from'])) {
            $query->where('created_at', '>=', Carbon::parse($validated['date_from'])->startOfDay());
        }

        if (! empty($validated['date_to'])) {
            $query->where('created_at', '<=', Carbon::parse($validated['date_to'])->endOfDay());
        }

        $paginator = $query->paginate($perPage);

        $emailTypes = EmailLog::query()
            ->distinct()
            ->orderBy('email_type')
            ->pluck('email_type')
            ->values();

        $summary = [
            'total' => EmailLog::query()->count(),
            'queued' => EmailLog::query()->where('status', EmailLog::STATUS_QUEUED)->count(),
            'sent' => EmailLog::query()->where('status', EmailLog::STATUS_SENT)->count(),
            'failed' => EmailLog::query()->where('status', EmailLog::STATUS_FAILED)->count(),
        ];

        return response()->json([
            'success' => true,
            'data' => collect($paginator->items())->map(fn (EmailLog $log) => $this->formatEmailLog($log))->values(),
            'filters' => [
                'email_types' => $emailTypes,
                'statuses' => EmailLog::STATUSES,
            ],
            'summary' => $summary,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function showEmailLog(EmailLog $emailLog): JsonResponse
    {
        $emailLog->load('user:id,name,email');

        return response()->json([
            'success' => true,
            'data' => $this->formatEmailLog($emailLog),
        ]);
    }

    public function loginLogs(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'action' => ['nullable', 'string', Rule::in(LoginLog::ACTIONS)],
            'status' => ['nullable', 'string', Rule::in(['success', 'failed'])],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $perPage = (int) ($validated['per_page'] ?? 15);
        $search = trim((string) ($validated['search'] ?? ''));
        $action = trim((string) ($validated['action'] ?? ''));
        $status = trim((string) ($validated['status'] ?? ''));

        $query = LoginLog::query()
            ->with('user:id,name,email')
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search): void {
                $q->where('email', 'like', "%{$search}%")
                    ->orWhere('user_name', 'like', "%{$search}%")
                    ->orWhere('ip_address', 'like', "%{$search}%")
                    ->orWhere('browser_summary', 'like', "%{$search}%");
            });
        }

        if ($action !== '') {
            $query->where('action', $action);
        }

        if ($status !== '') {
            $query->where('status', $status);
        }

        if (! empty($validated['date_from'])) {
            $query->where('created_at', '>=', Carbon::parse($validated['date_from'])->startOfDay());
        }

        if (! empty($validated['date_to'])) {
            $query->where('created_at', '<=', Carbon::parse($validated['date_to'])->endOfDay());
        }

        $paginator = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data' => collect($paginator->items())->map(fn (LoginLog $log) => $this->formatLoginLog($log))->values(),
            'filters' => [
                'actions' => LoginLog::ACTIONS,
                'statuses' => ['success', 'failed'],
            ],
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function auditLogs(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'module' => ['nullable', 'string', 'max:80'],
            'action' => ['nullable', 'string', 'max:60'],
            'actor_id' => ['nullable', 'integer', 'min:1'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $perPage = (int) ($validated['per_page'] ?? 15);
        $search = trim((string) ($validated['search'] ?? ''));
        $module = trim((string) ($validated['module'] ?? ''));
        $action = trim((string) ($validated['action'] ?? ''));

        $query = AuditLog::query()
            ->with('actor:id,name,email')
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search): void {
                $q->where('actor_name', 'like', "%{$search}%")
                    ->orWhere('actor_email', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhere('module', 'like', "%{$search}%")
                    ->orWhere('subject_type', 'like', "%{$search}%");

                if (ctype_digit($search)) {
                    $q->orWhere('subject_id', (int) $search);
                }
            });
        }

        if ($module !== '') {
            $query->where('module', $module);
        }

        if ($action !== '') {
            $query->where('action', $action);
        }

        if (! empty($validated['actor_id'])) {
            $query->where('actor_user_id', (int) $validated['actor_id']);
        }

        if (! empty($validated['date_from'])) {
            $query->where('created_at', '>=', Carbon::parse($validated['date_from'])->startOfDay());
        }

        if (! empty($validated['date_to'])) {
            $query->where('created_at', '<=', Carbon::parse($validated['date_to'])->endOfDay());
        }

        $paginator = $query->paginate($perPage);

        $modules = AuditLog::query()->distinct()->orderBy('module')->pluck('module')->values();
        $actions = AuditLog::query()->distinct()->orderBy('action')->pluck('action')->values();
        $actors = AuditLog::query()
            ->whereNotNull('actor_user_id')
            ->select('actor_user_id', 'actor_name', 'actor_email')
            ->distinct()
            ->orderBy('actor_name')
            ->get()
            ->map(fn (AuditLog $row) => [
                'id' => $row->actor_user_id,
                'name' => $row->actor_name ?: $row->actor_email,
                'email' => $row->actor_email,
            ])
            ->values();

        return response()->json([
            'success' => true,
            'data' => collect($paginator->items())->map(fn (AuditLog $log) => $this->formatAuditLog($log))->values(),
            'filters' => [
                'modules' => $modules,
                'actions' => $actions,
                'actors' => $actors,
            ],
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function showAuditLog(AuditLog $auditLog): JsonResponse
    {
        $auditLog->load('actor:id,name,email');

        return response()->json([
            'success' => true,
            'data' => $this->formatAuditLog($auditLog),
        ]);
    }

    private function formatEmailLog(EmailLog $log): array
    {
        return [
            'id' => $log->id,
            'user_id' => $log->user_id,
            'user' => $log->user ? [
                'id' => $log->user->id,
                'name' => $log->user->name,
                'email' => $log->user->email,
            ] : null,
            'recipient_email' => $log->recipient_email,
            'email_type' => $log->email_type,
            'mailable_class' => $log->mailable_class ? class_basename($log->mailable_class) : null,
            'subject' => $log->subject,
            'status' => $log->status,
            'attempts' => $log->attempts,
            'failure_reason' => $log->failure_reason,
            'queue_job_id' => $log->queue_job_id,
            'queued_at' => $log->queued_at?->toIso8601String(),
            'sent_at' => $log->sent_at?->toIso8601String(),
            'failed_at' => $log->failed_at?->toIso8601String(),
            'created_at' => $log->created_at?->toIso8601String(),
        ];
    }

    private function formatLoginLog(LoginLog $log): array
    {
        return [
            'id' => $log->id,
            'user_id' => $log->user_id,
            'user' => $log->user ? [
                'id' => $log->user->id,
                'name' => $log->user->name,
                'email' => $log->user->email,
            ] : null,
            'email' => $log->email,
            'user_name' => $log->user?->name ?? $log->user_name,
            'user_role' => $log->user_role,
            'action' => $log->action,
            'status' => $log->status,
            'failure_reason' => $log->failure_reason,
            'ip_address' => $log->ip_address,
            'browser_summary' => $log->browser_summary,
            'user_agent' => $log->user_agent,
            'created_at' => $log->created_at?->toIso8601String(),
        ];
    }

    private function formatAuditLog(AuditLog $log): array
    {
        return [
            'id' => $log->id,
            'actor_user_id' => $log->actor_user_id,
            'actor_name' => $log->actor?->name ?? $log->actor_name,
            'actor_email' => $log->actor?->email ?? $log->actor_email,
            'actor_role' => $log->actor_role,
            'action' => $log->action,
            'module' => $log->module,
            'subject_type' => class_basename($log->subject_type),
            'subject_id' => $log->subject_id,
            'description' => $log->description,
            'old_values' => is_array($log->old_values) ? AuditLogService::sanitizeValues($log->old_values) : null,
            'new_values' => is_array($log->new_values) ? AuditLogService::sanitizeValues($log->new_values) : null,
            'ip_address' => $log->ip_address,
            'user_agent' => $log->user_agent,
            'created_at' => $log->created_at?->toIso8601String(),
        ];
    }
}
