<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class LocationSeeder extends Seeder
{
    public function run(): void
    {
        $locations = require __DIR__.'/data/location-data.php';

        foreach (['tbl_province', 'tbl_division', 'tbl_district', 'tbl_tehsil'] as $table) {
            foreach (array_chunk($locations[$table], 500) as $records) {
                DB::table($table)->insertOrIgnore($records);
            }
        }
    }
}
