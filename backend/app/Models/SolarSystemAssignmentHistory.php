<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
class SolarSystemAssignmentHistory extends Model
{
    public $timestamps=false;
    protected $fillable=['solar_installation_id','from_solar_system_id','to_solar_system_id','actor_user_id','action','reason','created_at'];
    protected function casts(): array{return ['created_at'=>'datetime'];}
    public function fromSystem(): BelongsTo{return $this->belongsTo(SolarSystem::class,'from_solar_system_id');}
    public function toSystem(): BelongsTo{return $this->belongsTo(SolarSystem::class,'to_solar_system_id');}
    public function actor(): BelongsTo{return $this->belongsTo(User::class,'actor_user_id');}
}
