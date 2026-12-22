<?php

namespace Database\Seeders;

use App\Models\SecuritySetting;
use Illuminate\Database\Seeder;

class SecuritySettingsSeeder extends Seeder
{
    public function run(): void
    {
        SecuritySetting::query()->firstOrCreate(
            ['id' => 1],
            ['policy' => SecuritySetting::defaults()]
        );
    }
}
