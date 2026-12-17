<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TwoFactorSetting extends Model
{
    protected $fillable = [
        'global_enabled',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'global_enabled' => 'boolean',
        ];
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public static function current(): self
    {
        $setting = static::query()->orderBy('id')->first();

        if (! $setting) {
            $setting = static::query()->create([
                'global_enabled' => false,
            ]);
        }

        return $setting;
    }

    public static function isGlobalEnabled(): bool
    {
        return (bool) static::current()->global_enabled;
    }
}
