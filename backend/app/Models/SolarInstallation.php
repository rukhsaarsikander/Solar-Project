<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SolarInstallation extends Model
{
    public const STATUSES = ['Assigned', 'Scheduled', 'In Progress', 'Completed', 'On Hold', 'Cancelled'];
    public const TRANSITIONS = [
        'Assigned' => ['Scheduled', 'On Hold', 'Cancelled'],
        'Scheduled' => ['Assigned', 'In Progress', 'On Hold', 'Cancelled'],
        'In Progress' => ['Completed', 'On Hold', 'Cancelled'],
        'On Hold' => ['Assigned', 'Scheduled', 'In Progress', 'Cancelled'],
        'Completed' => [], 'Cancelled' => [],
    ];

    protected $fillable = ['application_id','solar_system_id','district_id','assigned_by','system_reference','system_type','status','scheduled_date','started_at','completed_at','completion_details','remarks'];
    protected function casts(): array { return ['scheduled_date'=>'date', 'started_at'=>'datetime', 'completed_at'=>'datetime']; }
    public function application(): BelongsTo { return $this->belongsTo(SolarApplication::class, 'application_id'); }
    public function solarSystem(): BelongsTo { return $this->belongsTo(SolarSystem::class); }
    public function district(): BelongsTo { return $this->belongsTo(District::class, 'district_id', 'Id'); }
    public function assigner(): BelongsTo { return $this->belongsTo(User::class, 'assigned_by'); }
    public function histories(): HasMany { return $this->hasMany(InstallationStatusHistory::class)->latest('created_at'); }
    public function assignmentHistories(): HasMany { return $this->hasMany(SolarSystemAssignmentHistory::class)->latest('created_at'); }
}
