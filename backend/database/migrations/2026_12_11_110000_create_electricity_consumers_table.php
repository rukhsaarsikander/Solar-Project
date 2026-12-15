<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('electricity_consumers', function (Blueprint $table) {
            $table->id();
            $table->string('bill_reference_number', 32)->unique();
            $table->string('consumer_name', 150);
            $table->string('mobile_number', 20);
            $table->string('cnic', 20);
            $table->string('disco', 50);
            $table->string('district', 100);
            $table->text('address');
            $table->decimal('sanctioned_load', 6, 2);
            $table->unsignedInteger('monthly_units');
            $table->string('bill_month', 50)->default('June 2024');
            $table->boolean('has_defective_meter')->default(false);
            $table->unsignedTinyInteger('late_payment_count')->default(0);
            $table->boolean('has_electricity_theft')->default(false);
            $table->boolean('has_multiple_meters')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('electricity_consumers');
    }
};
