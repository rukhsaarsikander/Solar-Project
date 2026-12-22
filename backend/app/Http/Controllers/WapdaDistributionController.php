<?php
namespace App\Http\Controllers;
use App\Models\{WapdaDivision,WapdaSubDivision,Feeder};
use Illuminate\Http\{JsonResponse,Request};
class WapdaDistributionController extends Controller {
 public function divisions(): JsonResponse{return response()->json(['success'=>true,'data'=>WapdaDivision::where('is_active',true)->orderBy('name')->get()]);}
 public function subDivisions(Request $r): JsonResponse{$r->validate(['wapda_division_id'=>'required|integer|exists:wapda_divisions,id']);return response()->json(['success'=>true,'data'=>WapdaSubDivision::where('wapda_division_id',$r->integer('wapda_division_id'))->where('is_active',true)->orderBy('name')->get()]);}
 public function feeders(Request $r): JsonResponse{$r->validate(['wapda_sub_division_id'=>'required|integer|exists:wapda_sub_divisions,id']);return response()->json(['success'=>true,'data'=>Feeder::where('wapda_sub_division_id',$r->integer('wapda_sub_division_id'))->where('is_active',true)->orderBy('name')->get()]);}
}
