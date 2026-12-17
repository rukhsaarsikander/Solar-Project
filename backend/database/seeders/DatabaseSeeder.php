<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            LocationSeeder::class,
            RbacSeeder::class,
            SchemePhaseSeeder::class,
            CmsDefaultsSeeder::class,
            TwoFactorSettingsSeeder::class,
        ]);
    }
}
