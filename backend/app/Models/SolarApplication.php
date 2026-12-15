<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SolarApplication extends Model
{
    use HasFactory;

    protected $table = 'applications';

    public const STATUS_IN_PROCESS = 'In Process';

    public const STATUS_APPROVED = 'Approved';

    public const STATUS_REJECTED = 'Rejected';

    public const STATUSES = [
        self::STATUS_IN_PROCESS,
        self::STATUS_APPROVED,
        self::STATUS_REJECTED,
    ];

    protected $fillable = [
        'user_id',
        'phase_id',
        'electricity_consumer_id',
        'bill_reference_number',
        'status',
        'undertaking_accepted',
        'admin_remarks',
        'eligibility_summary',
        'submitted_at',
        'reviewed_by',
        'reviewed_at',
    ];

    protected function casts(): array
    {
        return [
            'undertaking_accepted' => 'boolean',
            'eligibility_summary' => 'array',
            'submitted_at' => 'datetime',
            'reviewed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function phase(): BelongsTo
    {
        return $this->belongsTo(SchemePhase::class, 'phase_id');
    }

    public function electricityConsumer(): BelongsTo
    {
        return $this->belongsTo(ElectricityConsumer::class, 'electricity_consumer_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
