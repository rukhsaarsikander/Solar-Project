<?php

namespace App\Observers;

use App\Models\CmsPage;
use App\Models\SolarApplication;
use App\Models\User;
use App\Services\AuditLogService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

class AuditableObserver
{
    public function created(Model $model): void
    {
        if (AuditLogService::isDisabled()) {
            return;
        }

        $actor = Auth::user();
        if (! $actor && $model instanceof User) {
            $actor = $model;
        }

        $label = class_basename($model);
        $description = "{$label} #{$model->getKey()} created.";

        AuditLogService::recordModelEvent(
            model: $model,
            action: 'created',
            oldValues: null,
            newValues: $model->getAttributes(),
            description: $description,
            explicitActor: $actor instanceof User ? $actor : null,
        );
    }

    public function updated(Model $model): void
    {
        if (AuditLogService::isDisabled()) {
            return;
        }

        $changes = $model->getChanges();
        if (empty($changes)) {
            return;
        }

        $oldValues = [];
        $newValues = [];

        foreach (array_keys($changes) as $attribute) {
            if (in_array(strtolower((string) $attribute), AuditLogService::EXCLUDED_ATTRIBUTES, true)) {
                continue;
            }

            $oldValues[$attribute] = $model->getOriginal($attribute);
            $newValues[$attribute] = $model->getAttribute($attribute);
        }

        // Track password changes safely without ever storing passwords or hashes.
        if ($model instanceof User && $model->wasChanged('password')) {
            $oldValues['password_changed'] = false;
            $newValues['password_changed'] = true;
        }

        if (empty($oldValues) && empty($newValues)) {
            return;
        }

        $action = $this->resolveUpdateAction($model, $changes);
        $label = class_basename($model);
        $description = "{$label} #{$model->getKey()} {$action}.";

        AuditLogService::recordModelEvent(
            model: $model,
            action: $action,
            oldValues: $oldValues,
            newValues: $newValues,
            description: $description,
        );
    }

    public function deleted(Model $model): void
    {
        if (AuditLogService::isDisabled()) {
            return;
        }

        $label = class_basename($model);
        $description = "{$label} #{$model->getKey()} deleted.";

        AuditLogService::recordModelEvent(
            model: $model,
            action: 'deleted',
            oldValues: $model->getOriginal(),
            newValues: null,
            description: $description,
        );
    }

    private function resolveUpdateAction(Model $model, array $changes): string
    {
        if ($model instanceof SolarApplication && array_key_exists('status', $changes)) {
            return match ($model->status) {
                SolarApplication::STATUS_APPROVED => 'approved',
                SolarApplication::STATUS_REJECTED => 'rejected',
                default => 'status_updated',
            };
        }

        if ($model instanceof CmsPage && array_key_exists('status', $changes)) {
            return $model->status === 'published' ? 'published' : 'unpublished';
        }

        return 'updated';
    }
}
