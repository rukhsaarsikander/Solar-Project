<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\{BelongsTo,HasMany};

class ElectricityConsumer extends Model
{
    use HasFactory;

    protected $fillable = [
        'bill_reference_number',
        'consumer_name',
        'mobile_number',
        'cnic',
        'disco',
        'district',
        'feeder_id',
        'address',
        'sanctioned_load',
        'monthly_units',
        'bill_month',
        'has_defective_meter',
        'late_payment_count',
        'has_electricity_theft',
        'has_multiple_meters',
    ];

    protected function casts(): array
    {
        return [
            'sanctioned_load' => 'float',
            'monthly_units' => 'integer',
            'has_defective_meter' => 'boolean',
            'late_payment_count' => 'integer',
            'has_electricity_theft' => 'boolean',
            'has_multiple_meters' => 'boolean',
        ];
    }

    public function applications(): HasMany
    {
        return $this->hasMany(SolarApplication::class, 'electricity_consumer_id');
    }

    public function feeder(): BelongsTo { return $this->belongsTo(Feeder::class); }
}
