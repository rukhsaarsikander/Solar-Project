<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->integer('district_id')->nullable()->after('user_id')->index();
            $table->foreign('district_id')->references('Id')->on('tbl_district')->restrictOnDelete();
        });

        DB::table('applications')->orderBy('id')->chunkById(200, function ($applications) {
            foreach ($applications as $application) {
                $districtId = DB::table('users')->where('id', $application->user_id)->value('district_id');
                if ($districtId && DB::table('tbl_district')->where('Id', $districtId)->exists()) {
                    DB::table('applications')->where('id', $application->id)->update(['district_id' => $districtId]);
                }
            }
        });
    }

    public function down(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->dropForeign(['district_id']);
            $table->dropColumn('district_id');
        });
    }
};
