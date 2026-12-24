<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DistrictManagerAssignment extends Model
{
    protected $fillable = ['district_id', 'manager_id', 'assigned_by', 'assigned_at', 'ended_at', 'is_active', 'remarks'];
    protected function casts(): array { return ['assigned_at'=>'datetime', 'ended_at'=>'datetime', 'is_active'=>'boolean']; }
    public function district(): BelongsTo { return $this->belongsTo(District::class, 'district_id', 'Id'); }
    public function manager(): BelongsTo { return $this->belongsTo(User::class, 'manager_id'); }
    public function assigner(): BelongsTo { return $this->belongsTo(User::class, 'assigned_by'); }
}
