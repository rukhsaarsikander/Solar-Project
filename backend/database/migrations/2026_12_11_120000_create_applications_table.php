<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('phase_id')->constrained('scheme_phases')->restrictOnDelete();
            $table->foreignId('electricity_consumer_id')->constrained('electricity_consumers')->restrictOnDelete();
            $table->string('bill_reference_number', 32)->index();
            $table->string('status', 32)->default('In Process')->index();
            $table->boolean('undertaking_accepted')->default(false);
            $table->text('admin_remarks')->nullable();
            $table->json('eligibility_summary')->nullable();
            $table->timestamp('submitted_at')->useCurrent();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'phase_id']);
            $table->index(['electricity_consumer_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('applications');
    }
};
