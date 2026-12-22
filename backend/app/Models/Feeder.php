<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\{BelongsTo,HasMany};
class Feeder extends Model { protected $guarded=[]; protected function casts(): array{return ['is_active'=>'boolean'];} public function subDivision(): BelongsTo{return $this->belongsTo(WapdaSubDivision::class,'wapda_sub_division_id');} public function consumers(): HasMany{return $this->hasMany(ElectricityConsumer::class);} public function applications(): HasMany{return $this->hasMany(SolarApplication::class,'selected_feeder_id');} }
