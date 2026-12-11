<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CmsPageSection extends Model
{
    protected $fillable = [
        'cms_page_id',
        'section_key',
        'heading_en',
        'heading_ur',
        'content_en',
        'content_ur',
        'image_path',
        'data_en',
        'data_ur',
        'sort_order',
        'is_active',
    ];

    protected $casts = [
        'data_en' => 'array',
        'data_ur' => 'array',
        'sort_order' => 'integer',
        'is_active' => 'boolean',
    ];

    public function page(): BelongsTo
    {
        return $this->belongsTo(CmsPage::class, 'cms_page_id');
    }
}
