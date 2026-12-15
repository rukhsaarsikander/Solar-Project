<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreSchemePhaseRequest;
use App\Http\Requests\Admin\UpdateSchemePhaseRequest;
use App\Models\ActivityLog;
use App\Models\SchemePhase;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class SchemePhaseController extends Controller
{
    public function active(): JsonResponse
    {
        $phases = SchemePhase::query()
            ->active()
            ->orderBy('year')
            ->orderBy('id')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $phases,
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->input('search', ''));
        $status = trim((string) $request->input('status', ''));

        $query = SchemePhase::query()
            ->orderBy('year')
            ->orderBy('id');

        if (Schema::hasTable('applications')) {
            $query->withCount('applications');
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('name_ur', 'like', "%{$search}%")
                    ->orWhere('year', 'like', "%{$search}%");
            });
        }

        if ($status === 'active') {
            $query->where('is_active', true);
        } elseif ($status === 'inactive') {
            $query->where('is_active', false);
        }

        return response()->json([
            'success' => true,
            'data' => $query->get(),
        ]);
    }

    public function store(StoreSchemePhaseRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $validated['is_active'] = $request->has('is_active') ? (bool) $validated['is_active'] : true;

        $phase = SchemePhase::query()->create($validated);

        ActivityLog::record(
            'admin.phase_created',
            "Admin created scheme phase {$phase->name}.",
            $request->user()->id,
            $request,
            ['phase_id' => $phase->id]
        );

        return response()->json([
            'success' => true,
            'message' => 'Scheme phase created successfully.',
            'data' => $phase->fresh(),
        ], 201);
    }

    public function update(UpdateSchemePhaseRequest $request, SchemePhase $phase): JsonResponse
    {
        $validated = $request->validated();
        if ($request->has('is_active')) {
            $validated['is_active'] = (bool) $validated['is_active'];
        }

        $phase->update($validated);

        ActivityLog::record(
            'admin.phase_updated',
            "Admin updated scheme phase {$phase->name}.",
            $request->user()->id,
            $request,
            ['phase_id' => $phase->id]
        );

        return response()->json([
            'success' => true,
            'message' => 'Scheme phase updated successfully.',
            'data' => $phase->fresh(),
        ]);
    }

    public function toggleStatus(Request $request, SchemePhase $phase): JsonResponse
    {
        $phase->forceFill(['is_active' => ! $phase->is_active])->save();

        $statusLabel = $phase->is_active ? 'activated' : 'deactivated';

        ActivityLog::record(
            'admin.phase_status_toggled',
            "Admin {$statusLabel} scheme phase {$phase->name}.",
            $request->user()->id,
            $request,
            ['phase_id' => $phase->id, 'is_active' => $phase->is_active]
        );

        return response()->json([
            'success' => true,
            'message' => "Scheme phase {$statusLabel} successfully.",
            'data' => $phase->fresh(),
        ]);
    }

    public function applications(Request $request, SchemePhase $phase): JsonResponse
    {
        if (! Schema::hasTable('applications')) {
            return response()->json([
                'success' => true,
                'phase' => $phase,
                'data' => [],
                'meta' => [
                    'current_page' => 1,
                    'last_page' => 1,
                    'per_page' => 10,
                    'total' => 0,
                ],
            ]);
        }

        $perPage = min(max((int) $request->integer('per_page', 10), 1), 100);
        $paginator = $phase->applications()
            ->with(['user:id,name,email,phone', 'electricityConsumer'])
            ->orderByDesc('id')
            ->paginate($perPage);

        return response()->json([
            'success' => true,
            'phase' => $phase,
            'data' => $paginator->items(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }
}
