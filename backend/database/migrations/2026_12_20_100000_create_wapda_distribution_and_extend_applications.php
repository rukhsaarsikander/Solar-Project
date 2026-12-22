<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('wapda_divisions', function (Blueprint $table) {
            $table->id(); $table->string('name'); $table->string('code')->nullable()->unique();
            $table->text('description')->nullable(); $table->boolean('is_active')->default(true)->index(); $table->timestamps();
            $table->unique('name');
        });
        Schema::create('wapda_sub_divisions', function (Blueprint $table) {
            $table->id(); $table->foreignId('wapda_division_id')->constrained()->restrictOnDelete();
            $table->string('name'); $table->string('code')->nullable(); $table->text('description')->nullable();
            $table->boolean('is_active')->default(true)->index(); $table->timestamps();
            $table->unique(['wapda_division_id', 'name']); $table->unique(['wapda_division_id', 'code']);
        });
        Schema::create('feeders', function (Blueprint $table) {
            $table->id(); $table->foreignId('wapda_sub_division_id')->constrained()->restrictOnDelete();
            $table->string('name'); $table->string('code')->nullable(); $table->text('description')->nullable();
            $table->boolean('is_active')->default(true)->index(); $table->timestamps();
            $table->unique(['wapda_sub_division_id', 'name']); $table->unique(['wapda_sub_division_id', 'code']);
        });
        Schema::table('electricity_consumers', function (Blueprint $table) {
            $table->foreignId('feeder_id')->nullable()->after('district')->constrained('feeders')->restrictOnDelete();
        });
        Schema::table('applications', function (Blueprint $table) {
            $table->foreignId('selected_feeder_id')->nullable()->after('electricity_consumer_id')->constrained('feeders')->restrictOnDelete();
            $table->string('feeder_verification_status', 20)->default('Pending')->index();
            $table->timestamp('feeder_verified_at')->nullable();
            $table->foreignId('feeder_verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('feeder_verification_remarks')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->dropConstrainedForeignId('feeder_verified_by'); $table->dropConstrainedForeignId('selected_feeder_id');
            $table->dropColumn(['feeder_verification_status','feeder_verified_at','feeder_verification_remarks']);
        });
        Schema::table('electricity_consumers', fn (Blueprint $table) => $table->dropConstrainedForeignId('feeder_id'));
        Schema::dropIfExists('feeders'); Schema::dropIfExists('wapda_sub_divisions'); Schema::dropIfExists('wapda_divisions');
    }
};
