<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
class SolarSystem extends Model
{
    public const STATUSES=['Unallocated','Allocated','Assigned','Maintenance','Retired'];
    protected $fillable=['serial_number','model_name','manufacturer','capacity_kw','district_id','status','is_dummy','specifications','remarks'];
    protected function casts(): array{return ['capacity_kw'=>'decimal:2','is_dummy'=>'boolean','specifications'=>'array'];}
    public function district(): BelongsTo{return $this->belongsTo(District::class,'district_id','Id');}
    public function installation(): HasOne{return $this->hasOne(SolarInstallation::class);}
}
