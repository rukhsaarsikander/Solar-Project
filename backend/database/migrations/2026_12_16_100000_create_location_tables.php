<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('tbl_province')) {
            Schema::create('tbl_province', function (Blueprint $table) {
                $table->integer('id')->autoIncrement();
                $table->string('name')->nullable();
                $table->string('urdu_name')->nullable();
                $table->integer('created_by')->nullable();
                $table->integer('created')->nullable();
                $table->char('status', 1)->nullable()->default('Y');
                $table->primary('id');
                $table->engine('InnoDB');
                $table->charset('utf8mb3');
                $table->collation('utf8mb3_general_ci');
            });
        }

        if (! Schema::hasTable('tbl_division')) {
            Schema::create('tbl_division', function (Blueprint $table) {
                $table->integer('id')->autoIncrement();
                $table->string('name')->nullable();
                $table->string('urdu_name')->nullable();
                $table->integer('province_id')->nullable();
                $table->integer('created_at');
                $table->integer('created_by')->nullable();
                $table->enum('status', ['Y', 'N'])->nullable()->default('N');
                $table->integer('updated_at')->nullable();
                $table->integer('updated_by')->nullable();
                $table->primary('id');
                $table->engine('InnoDB');
                $table->charset('utf8mb4');
                $table->collation('utf8mb4_bin');
            });
        }

        if (! Schema::hasTable('tbl_district')) {
            Schema::create('tbl_district', function (Blueprint $table) {
                $table->integer('Id')->autoIncrement();
                $table->string('district_name')->nullable(false);
                $table->string('urdu_name')->nullable();
                $table->string('district_code', 10)->nullable();
                $table->integer('province_id')->nullable();
                $table->integer('division_id');
                $table->string('lat', 20)->nullable();
                $table->string('long', 20)->nullable();
                $table->enum('active', ['Y', 'N'])->default('Y');
                $table->integer('created')->nullable();
                $table->integer('created_by')->nullable();
                $table->integer('updated')->nullable();
                $table->integer('updated_by')->nullable();
                $table->primary('Id');
                $table->index('active', 'active');
                $table->index('division_id', 'division_id');
                $table->index(['province_id', 'active'], 'idx_tbl_district_province_active');
                $table->index('province_id', 'province_id');
                $table->engine('InnoDB');
                $table->charset('utf8mb3');
                $table->collation('utf8mb3_general_ci');
            });
        }

        if (! Schema::hasTable('tbl_tehsil')) {
            Schema::create('tbl_tehsil', function (Blueprint $table) {
                $table->integer('id')->autoIncrement();
                $table->string('name');
                $table->string('urdu_name')->nullable();
                $table->unsignedInteger('province_id');
                $table->unsignedInteger('division_id');
                $table->unsignedInteger('district_id');
                $table->tinyInteger('status')->nullable();
                $table->timestamp('created_at')->nullable();
                $table->timestamp('updated_at')->nullable();
                $table->integer('created_by')->nullable();
                $table->integer('updated_by')->nullable();
                $table->enum('active', ['Y', 'N'])->default('Y');
                $table->primary('id');
                $table->engine('InnoDB');
                $table->charset('utf8mb4');
                $table->collation('utf8mb4_unicode_ci');
            });
        }
    }

    public function down(): void
    {
        // Keep imported location tables and their reference data intact on rollback.
    }
};
