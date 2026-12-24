<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class District extends Model
{
    protected $table = 'tbl_district';

    protected $primaryKey = 'Id';

    public $timestamps = false;

    protected $fillable = [
        'district_name',
        'urdu_name',
        'district_code',
        'province_id',
        'division_id',
        'lat',
        'long',
        'geojson',
        'active',
    ];

    protected $casts = [
        'geojson' => 'array',
    ];

    public function province(): BelongsTo
    {
        return $this->belongsTo(Province::class, 'province_id', 'id');
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class, 'district_id', 'Id');
    }

    public function seatAllocation(): HasOne { return $this->hasOne(DistrictSeatAllocation::class, 'district_id', 'Id'); }
    public function managerAssignments(): HasMany { return $this->hasMany(DistrictManagerAssignment::class, 'district_id', 'Id'); }
    public function activeManagerAssignment(): HasOne { return $this->hasOne(DistrictManagerAssignment::class, 'district_id', 'Id')->where('is_active', true)->latestOfMany(); }

    /**
     * Extract and validate a GeoJSON geometry array from the stored geojson column.
     */
    public static function extractValidGeometry(mixed $raw): ?array
    {
        if (is_string($raw)) {
            $decoded = json_decode($raw, true);
            $raw = json_last_error() === JSON_ERROR_NONE ? $decoded : null;
        }

        if (! is_array($raw)) {
            return null;
        }

        if (($raw['type'] ?? null) === 'Feature' && is_array($raw['geometry'] ?? null)) {
            $raw = $raw['geometry'];
        }

        $type = $raw['type'] ?? null;
        if (! is_string($type)) {
            return null;
        }

        if ($type === 'GeometryCollection') {
            $geometries = $raw['geometries'] ?? null;
            if (! is_array($geometries) || $geometries === []) {
                return null;
            }

            return [
                'type' => 'GeometryCollection',
                'geometries' => $geometries,
            ];
        }

        $allowedTypes = ['Point', 'MultiPoint', 'LineString', 'MultiLineString', 'Polygon', 'MultiPolygon'];
        if (! in_array($type, $allowedTypes, true)) {
            return null;
        }

        $coordinates = $raw['coordinates'] ?? null;
        if (! is_array($coordinates) || $coordinates === []) {
            return null;
        }

        return [
            'type' => $type,
            'coordinates' => $coordinates,
        ];
    }
}
