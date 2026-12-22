<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->string('application_reference', 40)->nullable()->after('id');
            $table->string('ballot_result', 20)->nullable()->after('status')->index();
            $table->timestamp('ballot_result_updated_at')->nullable()->after('ballot_result');
        });

        DB::table('applications')->orderBy('id')->get(['id', 'phase_id'])->each(function ($application) {
            $year = DB::table('scheme_phases')->where('id', $application->phase_id)->value('year') ?? now()->year;
            DB::table('applications')->where('id', $application->id)->update([
                'application_reference' => sprintf('SOL-%s-%03d', $year, $application->id),
            ]);
        });
        Schema::table('applications', fn (Blueprint $table) => $table->unique('application_reference'));

        Schema::create('ballot_imports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('uploaded_by')->constrained('users')->restrictOnDelete();
            $table->string('original_filename');
            $table->string('stored_path');
            $table->string('file_hash', 64)->index();
            $table->string('status', 20)->default('Previewed')->index();
            $table->unsignedInteger('total_rows')->default(0);
            $table->unsignedInteger('valid_rows')->default(0);
            $table->unsignedInteger('invalid_rows')->default(0);
            $table->json('preview_rows')->nullable();
            $table->json('error_report')->nullable();
            $table->timestamp('imported_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ballot_imports');
        Schema::table('applications', function (Blueprint $table) {
            $table->dropUnique(['application_reference']);
            $table->dropColumn(['application_reference', 'ballot_result', 'ballot_result_updated_at']);
        });
    }
};
