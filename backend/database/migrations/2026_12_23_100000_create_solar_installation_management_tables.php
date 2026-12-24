<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        $this->createIfMissing('district_seat_allocations', function (Blueprint $table) {
            $table->id();
            // tbl_district.Id is a legacy signed INT in the deployed database.
            $table->integer('district_id')->unique();
            $table->unsignedInteger('approved_seats')->default(0);
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('remarks')->nullable();
            $table->timestamps();
            $table->foreign('district_id')->references('Id')->on('tbl_district')->restrictOnDelete();
        });

        $this->createIfMissing('district_manager_assignments', function (Blueprint $table) {
            $table->id();
            $table->integer('district_id');
            $table->foreignId('manager_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('assigned_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('assigned_at')->useCurrent();
            $table->timestamp('ended_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->text('remarks')->nullable();
            $table->timestamps();
            $table->index(['district_id', 'is_active']);
            $table->index(['manager_id', 'is_active']);
            $table->foreign('district_id')->references('Id')->on('tbl_district')->restrictOnDelete();
        });

        $this->createIfMissing('solar_installations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->unique()->constrained('applications')->restrictOnDelete();
            $table->integer('district_id');
            $table->foreignId('assigned_by')->constrained('users')->restrictOnDelete();
            $table->string('system_reference', 50)->unique();
            $table->string('system_type', 100)->nullable();
            $table->string('status', 32)->default('Assigned')->index();
            $table->date('scheduled_date')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->text('completion_details')->nullable();
            $table->text('remarks')->nullable();
            $table->timestamps();
            $table->index(['district_id', 'status']);
            $table->foreign('district_id')->references('Id')->on('tbl_district')->restrictOnDelete();
        });

        $this->createIfMissing('installation_status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('solar_installation_id')->constrained('solar_installations')->cascadeOnDelete();
            $table->string('from_status', 32)->nullable();
            $table->string('to_status', 32);
            $table->date('scheduled_date')->nullable();
            $table->text('remarks')->nullable();
            $table->text('completion_details')->nullable();
            $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['solar_installation_id', 'created_at'], 'install_status_history_lookup_idx');
        });
    }

    private function createIfMissing(string $table, Closure $definition): void
    {
        if (! Schema::hasTable($table)) {
            Schema::create($table, $definition);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('installation_status_histories');
        Schema::dropIfExists('solar_installations');
        Schema::dropIfExists('district_manager_assignments');
        Schema::dropIfExists('district_seat_allocations');
    }
};
