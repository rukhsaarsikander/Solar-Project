<?php

namespace App\Services;

use App\Models\SecuritySetting;
use Illuminate\Cache\RateLimiter;
use Illuminate\Http\Request;

class AuthThrottleService
{
    public function __construct(private readonly RateLimiter $limiter) {}

    public function blocked(string $scope, string $identity, Request $request): ?int
    {
        $policy = SecuritySetting::policy();
        if ($policy['max_login_attempts'] === null) return null;

        $emailKey = $this->key($scope, 'identity', $identity);
        $ipKey = $this->key($scope, 'ip', (string) $request->ip());
        $emailLimit = (int) $policy['max_login_attempts'];
        $ipLimit = max(10, $emailLimit * 5);

        $waits = [];
        if ($this->limiter->tooManyAttempts($emailKey, $emailLimit)) $waits[] = $this->limiter->availableIn($emailKey);
        if ($this->limiter->tooManyAttempts($ipKey, $ipLimit)) $waits[] = $this->limiter->availableIn($ipKey);

        return $waits ? max($waits) : null;
    }

    public function hit(string $scope, string $identity, Request $request): void
    {
        $policy = SecuritySetting::policy();
        if ($policy['max_login_attempts'] === null) return;
        $decay = (int) $policy['lock_minutes'] * 60;
        $this->limiter->hit($this->key($scope, 'identity', $identity), $decay);
        $this->limiter->hit($this->key($scope, 'ip', (string) $request->ip()), $decay);
    }

    public function clearIdentity(string $scope, string $identity): void
    {
        $this->limiter->clear($this->key($scope, 'identity', $identity));
    }

    private function key(string $scope, string $type, string $value): string
    {
        return 'auth:'.$scope.':'.$type.':'.hash('sha256', mb_strtolower(trim($value)));
    }
}
