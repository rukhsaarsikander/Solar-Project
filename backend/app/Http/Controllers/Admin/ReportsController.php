<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SolarApplication;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportsController extends Controller
{
    private const TYPES = ['users', 'applications', 'eligibility', 'email-verification', 'consumer-verification', 'ballot', 'installations'];

    public function summary(Request $request): JsonResponse
    {
        $filters = $this->filters($request);
        $users = $this->usersQuery($filters);
        $apps = $this->applicationsQuery($filters);

        $districtRows = (clone $apps)
            ->selectRaw("COALESCE(d.district_name, ec.district, 'Unknown') as district")
            ->selectRaw('a.id as app_id')
            ->selectRaw('a.user_id as app_user_id');

        $districts = DB::query()
            ->fromSub($districtRows, 'app_districts')
            ->select('district')
            ->selectRaw('COUNT(DISTINCT app_id) as applications')
            ->selectRaw('COUNT(DISTINCT app_user_id) as users')
            ->groupBy('district')
            ->orderByDesc('applications')
            ->get();

        $reasonCounts = [];
        foreach ((clone $apps)->whereRaw("JSON_EXTRACT(a.eligibility_summary, '$.is_eligible') = false")
            ->pluck('a.eligibility_summary') as $summary) {
            foreach ((json_decode($summary, true)['reasons'] ?? []) as $reason) {
                $code = $reason['code'] ?? 'UNKNOWN';
                $reasonCounts[$code] = ($reasonCounts[$code] ?? 0) + 1;
            }
        }
        arsort($reasonCounts);

        return response()->json([
            'success' => true,
            'generated_at' => now()->toIso8601String(),
            'summary' => [
                'users' => [
                    'total' => (clone $users)->count('u.id'),
                    'active' => (clone $users)->where('u.is_active', true)->count('u.id'),
                    'inactive' => (clone $users)->where('u.is_active', false)->count('u.id'),
                    'verified' => (clone $users)->whereNotNull('u.email_verified_at')->count('u.id'),
                    'unverified' => (clone $users)->whereNull('u.email_verified_at')->count('u.id'),
                ],
                'applications' => $this->groupCounts((clone $apps), 'a.status', SolarApplication::STATUSES, 'In Process'),
                'eligibility' => [
                    'eligible' => (clone $apps)->whereRaw("JSON_EXTRACT(a.eligibility_summary, '$.is_eligible') = true")->count('a.id'),
                    'ineligible' => (clone $apps)->whereRaw("JSON_EXTRACT(a.eligibility_summary, '$.is_eligible') = false")->count('a.id'),
                    'rejection_reasons' => collect($reasonCounts)->map(fn ($count, $code) => ['reason' => $code, 'count' => $count])->values(),
                ],
                'verification' => $this->groupCounts((clone $apps), 'a.feeder_verification_status', ['Pending', 'Verified', 'Rejected', 'Mismatch']),
                'ballot' => $this->groupCounts((clone $apps), 'a.ballot_result', SolarApplication::BALLOT_RESULTS, 'Pending'),
                'installations' => ['available' => false, 'message' => 'No installation records are stored in the current schema.'],
            ],
            'districts' => $districts,
            'registration_trend' => (clone $users)->selectRaw('DATE(u.created_at) date, COUNT(*) count')->groupByRaw('DATE(u.created_at)')->orderBy('date')->get(),
            'application_trend' => (clone $apps)->selectRaw('DATE(a.submitted_at) date, COUNT(*) count')->groupByRaw('DATE(a.submitted_at)')->orderBy('date')->get(),
            'options' => $this->filterOptions(),
        ]);
    }

    public function options(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'options' => $this->filterOptions(),
        ]);
    }

    public function index(Request $request, string $type): JsonResponse
    {
        abort_unless(in_array($type, self::TYPES, true), 404);
        if ($type === 'installations') return response()->json(['success' => true, 'data' => [], 'meta' => ['current_page' => 1, 'last_page' => 1, 'total' => 0], 'available' => false]);
        $query = $this->reportQuery($type, $this->filters($request));
        $perPage = min(max((int) $request->input('per_page', 15), 5), 100);
        $page = $query->paginate($perPage)->withQueryString();
        return response()->json(['success' => true, 'data' => $page->items(), 'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total()]]);
    }

    public function export(Request $request, string $type): StreamedResponse
    {
        abort_unless(in_array($type, self::TYPES, true) && $type !== 'installations', 404);
        $query = $this->reportQuery($type, $this->filters($request));
        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            $first = true;
            $query->orderByDesc('recorded_at')->chunk(500, function ($rows) use ($out, &$first) {
                foreach ($rows as $row) {
                    $values = (array) $row;
                    if ($first) { fputcsv($out, array_keys($values)); $first = false; }
                    fputcsv($out, array_values($values));
                }
            });
            fclose($out);
        }, $type.'-report-'.now()->format('Y-m-d-His').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private function filters(Request $request): array
    {
        return $request->validate([
            'date_from' => ['nullable', 'date'], 'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'district_id' => ['nullable', 'integer', 'exists:tbl_district,Id'],
            'application_status' => ['nullable', 'in:'.implode(',', SolarApplication::STATUSES)],
            'eligibility_status' => ['nullable', 'in:Eligible,Ineligible'], 'email_status' => ['nullable', 'in:Verified,Unverified'],
            'ballot_result' => ['nullable', 'in:'.implode(',', SolarApplication::BALLOT_RESULTS)],
            'verification_status' => ['nullable', 'in:Pending,Verified,Rejected,Mismatch'],
            'installation_status' => ['nullable'], 'search' => ['nullable', 'string', 'max:100'], 'per_page' => ['nullable', 'integer', 'min:5', 'max:100'],
        ]);
    }

    private function usersQuery(array $f): Builder
    {
        $q = DB::table('users as u')->leftJoin('tbl_district as d', 'd.Id', '=', 'u.district_id');
        if ($f['date_from'] ?? null) $q->whereDate('u.created_at', '>=', $f['date_from']);
        if ($f['date_to'] ?? null) $q->whereDate('u.created_at', '<=', $f['date_to']);
        if ($f['district_id'] ?? null) $q->where('u.district_id', $f['district_id']);
        if (($f['email_status'] ?? null) === 'Verified') $q->whereNotNull('u.email_verified_at');
        if (($f['email_status'] ?? null) === 'Unverified') $q->whereNull('u.email_verified_at');
        if ($s = ($f['search'] ?? null)) $q->where(fn ($x) => $x->where('u.name', 'like', "%$s%")->orWhere('u.email', 'like', "%$s%"));
        return $q;
    }

    private function applicationsQuery(array $f): Builder
    {
        $q = DB::table('applications as a')->join('users as u', 'u.id', '=', 'a.user_id')->leftJoin('tbl_district as d', 'd.Id', '=', 'u.district_id')->leftJoin('electricity_consumers as ec', 'ec.id', '=', 'a.electricity_consumer_id');
        if ($f['date_from'] ?? null) $q->whereDate('a.submitted_at', '>=', $f['date_from']);
        if ($f['date_to'] ?? null) $q->whereDate('a.submitted_at', '<=', $f['date_to']);
        if ($f['district_id'] ?? null) $q->where('u.district_id', $f['district_id']);
        if ($f['application_status'] ?? null) $q->where('a.status', $f['application_status']);
        if ($f['ballot_result'] ?? null) $q->where('a.ballot_result', $f['ballot_result']);
        if ($f['verification_status'] ?? null) $q->where('a.feeder_verification_status', $f['verification_status']);
        if ($f['eligibility_status'] ?? null) $q->whereRaw("JSON_EXTRACT(a.eligibility_summary, '$.is_eligible') = ?", [$f['eligibility_status'] === 'Eligible' ? 'true' : 'false']);
        if (($f['email_status'] ?? null) === 'Verified') $q->whereNotNull('u.email_verified_at');
        if (($f['email_status'] ?? null) === 'Unverified') $q->whereNull('u.email_verified_at');
        if ($s = ($f['search'] ?? null)) $q->where(fn ($x) => $x->where('a.application_reference', 'like', "%$s%")->orWhere('u.name', 'like', "%$s%")->orWhere('a.bill_reference_number', 'like', "%$s%"));
        return $q;
    }

    private function reportQuery(string $type, array $f): Builder
    {
        if (in_array($type, ['users', 'email-verification'], true)) return $this->usersQuery($f)->select(['u.id', 'u.name', 'u.email', 'd.district_name as district', DB::raw("IF(u.is_active, 'Active', 'Inactive') account_status"), DB::raw("IF(u.email_verified_at IS NULL, 'Unverified', 'Verified') email_status"), 'u.created_at as recorded_at']);
        $q = $this->applicationsQuery($f);
        $base = ['a.application_reference', 'u.name as applicant', 'd.district_name as district', 'a.status as application_status'];
        return match ($type) {
            'applications' => $q->select([...$base, 'a.bill_reference_number', 'a.submitted_at as recorded_at']),
            'eligibility' => $q->select([...$base, DB::raw("IF(JSON_EXTRACT(a.eligibility_summary, '$.is_eligible') = true, 'Eligible', 'Ineligible') eligibility_status"), DB::raw("JSON_UNQUOTE(JSON_EXTRACT(a.eligibility_summary, '$.reasons')) rejection_reasons"), 'a.submitted_at as recorded_at']),
            'consumer-verification' => $q->select([...$base, 'ec.consumer_name', 'a.bill_reference_number', 'a.feeder_verification_status as verification_status', 'a.feeder_verified_at as recorded_at']),
            'ballot' => $q->select([...$base, DB::raw("COALESCE(a.ballot_result, 'Pending') ballot_result"), DB::raw('COALESCE(a.ballot_result_updated_at, a.submitted_at) recorded_at')]),
        };
    }

    private function filterOptions(): array
    {
        $districts = DB::table('tbl_district')
            ->where('active', 'Y')
            ->orderBy('district_name')
            ->get(['Id as id', 'district_name as name'])
            ->map(fn ($district) => [
                'id' => (int) $district->id,
                'name' => $district->name,
            ])
            ->values();

        return [
            'districts' => $districts,
            'application_statuses' => $this->mergeDistinctValues('status', SolarApplication::STATUSES),
            'eligibility_statuses' => ['Eligible', 'Ineligible'],
            'email_statuses' => ['Verified', 'Unverified'],
            'ballot_results' => $this->mergeDistinctValues('ballot_result', SolarApplication::BALLOT_RESULTS),
            'verification_statuses' => $this->mergeDistinctValues('feeder_verification_status', ['Pending', 'Verified', 'Rejected', 'Mismatch']),
            'installation_statuses' => [],
        ];
    }

    private function mergeDistinctValues(string $column, array $defaults): array
    {
        $existing = DB::table('applications')
            ->whereNotNull($column)
            ->where($column, '!=', '')
            ->distinct()
            ->pluck($column)
            ->all();

        return collect($defaults)
            ->merge($existing)
            ->unique()
            ->values()
            ->all();
    }

    private function groupCounts(Builder $q, string $column, array $values, ?string $nullLabel = null): array
    {
        $rows = (clone $q)->selectRaw("COALESCE($column, ?) label, COUNT(DISTINCT a.id) count", [$nullLabel ?? 'Unknown'])->groupBy($column)->pluck('count', 'label');
        $result = ['total' => (clone $q)->count('a.id')];
        foreach ($values as $value) $result[strtolower(str_replace(' ', '_', $value))] = (int) ($rows[$value] ?? 0);
        if ($nullLabel) $result[strtolower(str_replace(' ', '_', $nullLabel))] = (int) ($rows[$nullLabel] ?? 0);
        return $result;
    }
}
