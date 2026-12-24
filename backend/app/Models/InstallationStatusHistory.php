<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InstallationStatusHistory extends Model
{
    public $timestamps = false;
    protected $fillable = ['solar_installation_id','from_status','to_status','scheduled_date','remarks','completion_details','changed_by','created_at'];
    protected function casts(): array { return ['scheduled_date'=>'date', 'created_at'=>'datetime']; }
    public function installation(): BelongsTo { return $this->belongsTo(SolarInstallation::class, 'solar_installation_id'); }
    public function changer(): BelongsTo { return $this->belongsTo(User::class, 'changed_by'); }
}
