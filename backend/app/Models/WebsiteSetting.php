<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class WebsiteSetting extends Model
{
    protected $appends = ['logo_url', 'logo_white_url'];

    protected $fillable = [
        'site_name_en',
        'site_name_ur',
        'government_label_en',
        'government_label_ur',
        'nav_user_guide_en',
        'nav_user_guide_ur',
        'nav_application_result_en',
        'nav_application_result_ur',
        'nav_login_en',
        'nav_login_ur',
        'contact_label_en',
        'contact_label_ur',
        'contact_email',
        'contact_phone',
        'contact_address_en',
        'contact_address_ur',
        'footer_description_en',
        'footer_description_ur',
        'logo_path',
        'logo_white_path',
    ];

    public function getLogoUrlAttribute(): ?string
    {
        return $this->logo_path ? Storage::disk('public')->url($this->logo_path) : null;
    }

    public function getLogoWhiteUrlAttribute(): ?string
    {
        return $this->logo_white_path ? Storage::disk('public')->url($this->logo_white_path) : null;
    }
}
