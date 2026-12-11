<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckRole
{
    /**
     * Require at least one matching role (supports pipe-separated roles e.g. role:admin|manager).
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated.',
            ], 401);
        }

        $allowedRoles = collect($roles)
            ->flatMap(fn (string $role) => explode('|', $role))
            ->map(fn (string $role) => trim($role))
            ->filter()
            ->values()
            ->all();

        if (empty($allowedRoles) || ! $user->hasAnyRole($allowedRoles)) {
            return response()->json([
                'success' => false,
                'message' => 'Forbidden. You do not have the required role to perform this action.',
            ], 403);
        }

        return $next($request);
    }
}
