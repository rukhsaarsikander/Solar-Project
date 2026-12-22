<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void { Schema::table('system_logs', fn (Blueprint $table) => $table->string('fingerprint',64)->nullable()->unique()->after('id')); }
    public function down(): void { Schema::table('system_logs', fn (Blueprint $table) => $table->dropUnique(['fingerprint'])->dropColumn('fingerprint')); }
};
