<?php

namespace App\Http\Middleware;

use App\Services\AuditLogService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Log;

class LogApiRequest
{
    public function handle(Request $request, Closure $next): Response
    {
        $correlationId = $request->headers->get('X-Correlation-ID');
        if (! is_string($correlationId) || ! Str::isUuid($correlationId)) $correlationId = (string) Str::uuid();
        $request->attributes->set('correlation_id', $correlationId);
        $response = $next($request);
        $response->headers->set('X-Correlation-ID', $correlationId);
        return $response;
    }

    public function terminate(Request $request, Response $response): void
    {
        $route = $request->route();
        if ($route === null) {
            return;
        }

        AuditLogService::recordCustom('request', 'api_requests', self::class, null, null, [
            'method' => $request->method(),
            'route' => $route->uri(),
            'status' => $response->getStatusCode(),
        ], explicitActor: $request->user());
        if ($response->getStatusCode() >= 500) Log::error('API request failed.', ['module'=>'api','error_code'=>$response->getStatusCode(),'method'=>$request->method(),'route'=>$route->uri()]);
        elseif ($response->getStatusCode() >= 400) Log::warning('API request returned an error response.', ['module'=>'api','error_code'=>$response->getStatusCode(),'method'=>$request->method(),'route'=>$route->uri()]);
    }
}
