<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
class WapdaDivision extends Model { protected $guarded=[]; protected function casts(): array{return ['is_active'=>'boolean'];} public function subDivisions(): HasMany{return $this->hasMany(WapdaSubDivision::class);} }
