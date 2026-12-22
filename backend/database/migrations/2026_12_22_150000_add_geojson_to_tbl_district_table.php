<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('tbl_district') && ! Schema::hasColumn('tbl_district', 'geojson')) {
            Schema::table('tbl_district', function (Blueprint $table) {
                $table->json('geojson')->nullable()->after('long');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('tbl_district') && Schema::hasColumn('tbl_district', 'geojson')) {
            Schema::table('tbl_district', function (Blueprint $table) {
                $table->dropColumn('geojson');
            });
        }
    }
};
