<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\{BelongsTo,HasMany};
class WapdaSubDivision extends Model { protected $guarded=[]; protected function casts(): array{return ['is_active'=>'boolean'];} public function division(): BelongsTo{return $this->belongsTo(WapdaDivision::class,'wapda_division_id');} public function feeders(): HasMany{return $this->hasMany(Feeder::class);} }
