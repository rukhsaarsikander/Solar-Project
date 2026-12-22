<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\TrustedDevice;
use App\Services\TrustedDeviceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TrustedDeviceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $devices = $request->user()->trustedDevices()->whereNull('revoked_at')->where('expires_at', '>', now())
            ->latest('last_used_at')->get(['id', 'name', 'ip_address', 'last_used_at', 'expires_at', 'created_at']);
        return response()->json(['data' => $devices]);
    }

    public function destroy(Request $request, TrustedDevice $trustedDevice, TrustedDeviceService $service): JsonResponse
    {
        abort_unless($trustedDevice->user_id === $request->user()->id, 404);
        $trustedDevice->update(['revoked_at' => now()]);
        ActivityLog::record('trusted_device.revoked', "{$request->user()->name} revoked a trusted device.", $trustedDevice->id, $request);
        return response()->json(['success' => true, 'message' => 'Trusted device revoked.'])->withCookie($service->forget());
    }

    public function destroyAll(Request $request, TrustedDeviceService $service): JsonResponse
    {
        $service->revokeAll($request->user());
        ActivityLog::record('trusted_device.revoked_all', "{$request->user()->name} revoked all trusted devices.", $request->user()->id, $request);
        return response()->json(['success' => true, 'message' => 'All trusted devices revoked.'])->withCookie($service->forget());
    }
}
