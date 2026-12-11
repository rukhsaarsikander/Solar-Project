<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CmsAnnouncement extends Model
{
    protected $fillable = [
        'title_en',
        'title_ur',
        'content_en',
        'content_ur',
        'sort_order',
        'is_active',
        'published_at',
        'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
            'is_active' => 'boolean',
            'published_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }
}
