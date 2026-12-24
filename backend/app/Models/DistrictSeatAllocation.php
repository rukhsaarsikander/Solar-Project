<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DistrictSeatAllocation extends Model
{
    protected $fillable = ['district_id', 'approved_seats', 'updated_by', 'remarks'];
    protected $casts = ['approved_seats' => 'integer'];
    public function district(): BelongsTo { return $this->belongsTo(District::class, 'district_id', 'Id'); }
    public function updater(): BelongsTo { return $this->belongsTo(User::class, 'updated_by'); }
}
