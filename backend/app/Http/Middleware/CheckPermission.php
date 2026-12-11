<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckPermission
{
    /**
     * Require at least one matching permission (supports pipe-separated permissions).
     */
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated.',
            ], 401);
        }

        $requiredPermissions = collect($permissions)
            ->flatMap(fn (string $perm) => explode('|', $perm))
            ->map(fn (string $perm) => trim($perm))
            ->filter()
            ->values()
            ->all();

        $hasAny = collect($requiredPermissions)->contains(
            fn (string $permission) => $user->hasPermission($permission)
        );

        if (empty($requiredPermissions) || ! $hasAny) {
            return response()->json([
                'success' => false,
                'message' => 'Forbidden. You lack the required permission: '.implode(' or ', $requiredPermissions),
            ], 403);
        }

        return $next($request);
    }
}
