<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BallotImport;
use App\Models\SolarApplication;
use App\Services\AuditLogService;
use App\Services\BallotFileParser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use RuntimeException;
use Throwable;

class BallotManagementController extends Controller
{
    private const APPROVAL_REQUIRED = 'Only approved applications can participate in the ballot.';

    public function __construct(private readonly BallotFileParser $parser) {}

    public function index(Request $request): JsonResponse
    {
        $request->validate(['result' => ['nullable', Rule::in(['Selected','Waiting','Rejected','Pending'])]]);
        $query = SolarApplication::with(['user:id,name,email','phase:id,name,year'])->orderByDesc('id');
        if ($request->filled('search')) { $search=trim((string)$request->input('search')); $query->where(fn($q)=>$q->where('application_reference','like',"%{$search}%")->orWhere('bill_reference_number','like',"%{$search}%")->orWhereHas('user',fn($u)=>$u->where('name','like',"%{$search}%")->orWhere('email','like',"%{$search}%"))); }
        if ($request->input('result') === 'Pending') $query->whereNull('ballot_result');
        elseif ($request->filled('result')) $query->where('ballot_result',$request->input('result'));
        $page=$query->paginate(min(max($request->integer('per_page',15),1),100));
        $counts=['total'=>SolarApplication::count(),'announced'=>SolarApplication::whereNotNull('ballot_result')->count(),'selected'=>SolarApplication::where('ballot_result','Selected')->count(),'waiting'=>SolarApplication::where('ballot_result','Waiting')->count(),'rejected'=>SolarApplication::where('ballot_result','Rejected')->count(),'pending'=>SolarApplication::whereNull('ballot_result')->count()];
        return response()->json(['success'=>true,'counts'=>$counts,'data'=>$page]);
    }

    public function preview(Request $request): JsonResponse
    {
        $request->validate(['file'=>['required','file','max:5120','extensions:csv,xlsx']]);
        try { $rows=$this->parser->parse($request->file('file')); } catch (RuntimeException $e) { return response()->json(['message'=>$e->getMessage(),'errors'=>['file'=>[$e->getMessage()]]],422); }
        $references=collect($rows)->pluck('application_reference')->filter()->unique()->values();
        $existing = SolarApplication::whereIn('application_reference', $references)->pluck('status', 'application_reference');
        $duplicates=collect($rows)->groupBy('application_reference')->filter(fn($items,$key)=>$key!==''&&$items->count()>1)->keys()->all();
        $preview=[]; $errors=[];
        foreach ($rows as $row) {
            $reference = $row['application_reference'];
            $rowErrors = [];
            if ($reference === '') {
                $rowErrors[] = 'Application Reference is required.';
            } elseif (! $existing->has($reference)) {
                $rowErrors[] = 'Application reference does not exist.';
            } elseif ($existing[$reference] !== SolarApplication::STATUS_APPROVED) {
                $rowErrors[] = self::APPROVAL_REQUIRED;
            }
            if (! in_array($row['ballot_result'], SolarApplication::BALLOT_RESULTS, true)) {
                $rowErrors[] = 'Ballot Result must be Selected, Waiting, or Rejected.';
            }
            if (in_array($reference, $duplicates, true)) {
                $rowErrors[] = 'Duplicate application reference in file.';
            }
            $item = [...$row, 'valid' => $rowErrors === [], 'errors' => $rowErrors];
            $preview[] = $item;
            if ($rowErrors !== []) {
                $errors[] = $item;
            }
        }
        $file=$request->file('file');$stored=$file->storeAs('ballot-imports',now()->format('YmdHis').'-'.bin2hex(random_bytes(8)).'.'.strtolower($file->getClientOriginalExtension()));
        $import=BallotImport::create(['uploaded_by'=>$request->user()->id,'original_filename'=>$file->getClientOriginalName(),'stored_path'=>$stored,'file_hash'=>hash_file('sha256',$file->getRealPath()),'status'=>'Previewed','total_rows'=>count($preview),'valid_rows'=>count($preview)-count($errors),'invalid_rows'=>count($errors),'preview_rows'=>$preview,'error_report'=>$errors]);
        return response()->json(['success'=>true,'data'=>['import_id'=>$import->id,'filename'=>$import->original_filename,'total_rows'=>$import->total_rows,'valid_rows'=>$import->valid_rows,'invalid_rows'=>$import->invalid_rows,'rows'=>$preview]]);
    }

    public function confirm(Request $request, BallotImport $ballotImport): JsonResponse
    {
        if ($ballotImport->status !== 'Previewed') return response()->json(['message'=>'This import has already been processed.'],409);
        if ($ballotImport->invalid_rows > 0) return response()->json(['message'=>'Resolve every invalid row and upload the corrected file before importing.','errors'=>$ballotImport->error_report],422);
        try {
            DB::transaction(function () use ($ballotImport, $request) {
                foreach ($ballotImport->preview_rows as $row) {
                    $application = SolarApplication::where('application_reference', $row['application_reference'])
                        ->lockForUpdate()->firstOrFail();
                    if ($application->status !== SolarApplication::STATUS_APPROVED) {
                        throw new \DomainException("Row {$row['row_number']}: ".self::APPROVAL_REQUIRED);
                    }
                    if (! in_array($row['ballot_result'], SolarApplication::BALLOT_RESULTS, true)) {
                        throw new RuntimeException('Preview data is no longer valid.');
                    }
                    $application->update(['ballot_result' => $row['ballot_result'], 'ballot_result_updated_at' => now()]);
                }
                $ballotImport->update(['status' => 'Imported', 'imported_at' => now()]);
                AuditLogService::recordCustom('ballot.imported', 'ballot_imports', BallotImport::class, $ballotImport->id,
                    null, ['filename' => $ballotImport->original_filename, 'rows' => $ballotImport->valid_rows],
                    "Imported {$ballotImport->valid_rows} ballot results.", $request->user());
            });
        } catch (\DomainException $e) {
            $ballotImport->update(['status' => 'Failed', 'error_report' => [['message' => $e->getMessage()]]]);
            return response()->json(['message' => $e->getMessage().' No application results were changed.'], 422);
        } catch(Throwable $e){$ballotImport->update(['status'=>'Failed','error_report'=>[['message'=>$e->getMessage()]]]);return response()->json(['message'=>'The ballot import failed. No application results were changed.'],422);}
        return response()->json(['success'=>true,'message'=>"{$ballotImport->valid_rows} ballot results imported successfully.",'data'=>$ballotImport->fresh()]);
    }

    public function history(Request $request): JsonResponse
    {
        return response()->json(['success'=>true,'data'=>BallotImport::with('uploader:id,name,email')->orderByDesc('id')->paginate(min(max($request->integer('per_page',10),1),100))]);
    }
}
