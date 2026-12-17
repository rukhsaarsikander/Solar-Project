<?php

namespace Database\Seeders;

use App\Models\TwoFactorSetting;
use Illuminate\Database\Seeder;

class TwoFactorSettingsSeeder extends Seeder
{
    public function run(): void
    {
        TwoFactorSetting::query()->firstOrCreate(
            ['id' => 1],
            ['global_enabled' => false]
        );
    }
}
