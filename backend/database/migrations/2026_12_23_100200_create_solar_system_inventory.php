<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('solar_systems', function (Blueprint $table) {
            $table->id();
            $table->string('serial_number', 80)->unique();
            $table->string('model_name', 150);
            $table->string('manufacturer', 150)->nullable();
            $table->decimal('capacity_kw', 8, 2)->nullable();
            $table->integer('district_id')->nullable();
            $table->string('status', 24)->default('Unallocated')->index();
            $table->boolean('is_dummy')->default(false);
            $table->json('specifications')->nullable();
            $table->text('remarks')->nullable();
            $table->timestamps();
            $table->index(['district_id', 'status'], 'solar_system_district_status_idx');
            $table->foreign('district_id')->references('Id')->on('tbl_district')->restrictOnDelete();
        });

        Schema::table('solar_installations', function (Blueprint $table) {
            $table->foreignId('solar_system_id')->nullable()->after('application_id')->unique()->constrained('solar_systems')->restrictOnDelete();
        });

        // Preserve any assignments made before physical inventory was introduced.
        DB::table('solar_installations')->orderBy('id')->get()->each(function ($installation) {
            $systemId = DB::table('solar_systems')->insertGetId([
                'serial_number' => $installation->system_reference,
                'model_name' => $installation->system_type ?: 'Legacy assigned solar system',
                'district_id' => $installation->district_id,
                'status' => 'Assigned',
                'is_dummy' => false,
                'remarks' => 'Automatically preserved from an existing installation assignment.',
                'created_at' => now(), 'updated_at' => now(),
            ]);
            DB::table('solar_installations')->where('id', $installation->id)->update(['solar_system_id' => $systemId]);
        });

        Schema::create('solar_system_assignment_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('solar_installation_id')->constrained('solar_installations')->cascadeOnDelete();
            $table->foreignId('from_solar_system_id')->nullable()->constrained('solar_systems')->restrictOnDelete();
            $table->foreignId('to_solar_system_id')->constrained('solar_systems')->restrictOnDelete();
            $table->foreignId('actor_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 32);
            $table->text('reason');
            $table->timestamp('created_at')->useCurrent();
        });

        DB::table('solar_installations')->whereNotNull('solar_system_id')->get()->each(function ($installation) {
            DB::table('solar_system_assignment_histories')->insert([
                'solar_installation_id'=>$installation->id, 'from_solar_system_id'=>null,
                'to_solar_system_id'=>$installation->solar_system_id, 'actor_user_id'=>$installation->assigned_by,
                'action'=>'Legacy Assignment', 'reason'=>'Preserved existing solar assignment during inventory migration.', 'created_at'=>$installation->created_at ?? now(),
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('solar_system_assignment_histories');
        Schema::table('solar_installations', fn (Blueprint $table) => $table->dropConstrainedForeignId('solar_system_id'));
        Schema::dropIfExists('solar_systems');
    }
};
