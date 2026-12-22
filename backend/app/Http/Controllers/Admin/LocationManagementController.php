<?php
namespace App\Http\Controllers\Admin;
use App\Http\Controllers\Controller;
use App\Models\{Province,Division,District,Tehsil};
use Illuminate\Http\{JsonResponse,Request};
use Illuminate\Validation\Rule;

class LocationManagementController extends Controller
{
    private function spec(string $type): array { return match($type) {
        'provinces'=>[Province::class,'id','name',null], 'divisions'=>[Division::class,'id','name','province_id'],
        'districts'=>[District::class,'Id','district_name','division_id'], 'tehsils'=>[Tehsil::class,'id','name','district_id'],
        default=>abort(404)
    }; }
    public function index(Request $r,string $type): JsonResponse { [$model,$pk,$name,$parent]=$this->spec($type); $q=$model::query(); if($r->filled('search'))$q->where($name,'like','%'.$r->string('search').'%'); if($parent&&$r->filled($parent))$q->where($parent,$r->integer($parent)); return response()->json(['success'=>true,'data'=>$q->orderBy($name)->paginate(min($r->integer('per_page',15),100))]); }
    public function store(Request $r,string $type): JsonResponse { return $this->save($r,$type,null); }
    public function update(Request $r,string $type,int $id): JsonResponse { return $this->save($r,$type,$id); }
    private function save(Request $r,string $type,?int $id): JsonResponse {
        [$model,$pk,$name,$parent]=$this->spec($type); $record=$id?$model::query()->findOrFail($id):new $model;
        $rules=['name'=>['required','string','max:255',Rule::unique($record->getTable(),$name)->ignore($id,$pk)],'urdu_name'=>['nullable','string','max:255']];
        if($type==='divisions')$rules['province_id']=['required','integer','exists:tbl_province,id'];
        if($type==='districts'){ $rules['division_id']=['required','integer','exists:tbl_division,id']; $rules['district_code']=['nullable','string','max:10']; }
        if($type==='tehsils')$rules['district_id']=['required','integer','exists:tbl_district,Id'];
        $v=$r->validate($rules); $record->{$name}=$v['name']; $record->urdu_name=$v['urdu_name']??null;
        if($type==='divisions'){ $record->province_id=$v['province_id']; if(!$id)$record->created_at=time(); $record->status='Y'; }
        if($type==='districts'){ $d=Division::findOrFail($v['division_id']); $record->division_id=$d->id; $record->province_id=$d->province_id; $record->district_code=$v['district_code']??null; $record->active='Y'; }
        if($type==='tehsils'){ $d=District::findOrFail($v['district_id']); $record->district_id=$d->Id; $record->division_id=$d->division_id; $record->province_id=$d->province_id; $record->active='Y'; }
        if($type==='provinces')$record->status='Y'; $record->save(); return response()->json(['success'=>true,'data'=>$record],$id?200:201);
    }
    public function destroy(string $type,int $id): JsonResponse { [$model]=$this->spec($type); $record=$model::findOrFail($id); $dependent=match($type){'provinces'=>Division::where('province_id',$id)->exists()||District::where('province_id',$id)->exists()||Tehsil::where('province_id',$id)->exists(),'divisions'=>District::where('division_id',$id)->exists()||Tehsil::where('division_id',$id)->exists(),'districts'=>Tehsil::where('district_id',$id)->exists(),default=>false}; if($dependent)return response()->json(['success'=>false,'message'=>'This location has dependent records and cannot be deleted.'],409); $record->delete(); return response()->json(['success'=>true,'message'=>'Location deleted.']); }
}
