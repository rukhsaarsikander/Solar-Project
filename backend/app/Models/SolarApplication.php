<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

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
    public const BALLOT_SELECTED = 'Selected';
    public const BALLOT_WAITING = 'Waiting';
    public const BALLOT_REJECTED = 'Rejected';
    public const BALLOT_RESULTS = [self::BALLOT_SELECTED, self::BALLOT_WAITING, self::BALLOT_REJECTED];

    protected $fillable = [
        'user_id',
        'district_id',
        'application_reference', 'ballot_result', 'ballot_result_updated_at',
        'phase_id',
        'electricity_consumer_id',
        'selected_feeder_id', 'feeder_verification_status', 'feeder_verified_at', 'feeder_verified_by', 'feeder_verification_remarks',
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
            'feeder_verified_at' => 'datetime',
            'ballot_result_updated_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function district(): BelongsTo
    {
        return $this->belongsTo(District::class, 'district_id', 'Id');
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
    public function selectedFeeder(): BelongsTo { return $this->belongsTo(Feeder::class, 'selected_feeder_id'); }
    public function feederVerifier(): BelongsTo { return $this->belongsTo(User::class, 'feeder_verified_by'); }
    public function installation(): HasOne { return $this->hasOne(SolarInstallation::class, 'application_id'); }

    protected static function booted(): void
    {
        static::created(function (SolarApplication $application) {
            if (! $application->application_reference) {
                $year = $application->phase()->value('year') ?? now()->year;
                $application->forceFill(['application_reference' => sprintf('SOL-%s-%03d', $year, $application->id)])->saveQuietly();
            }
        });
    }
}
