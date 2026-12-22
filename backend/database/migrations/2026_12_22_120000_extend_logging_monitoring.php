<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->string('status', 20)->default('success')->index()->after('description');
            $table->json('metadata')->nullable()->after('new_values');
            $table->uuid('correlation_id')->nullable()->index()->after('metadata');
        });
        Schema::table('email_logs', function (Blueprint $table) {
            $table->text('provider_response')->nullable()->after('failure_reason');
        });
        Schema::create('system_logs', function (Blueprint $table) {
            $table->id();
            $table->string('severity', 20)->index();
            $table->string('module', 100)->default('application')->index();
            $table->text('message');
            $table->string('request_method', 10)->nullable();
            $table->string('endpoint', 500)->nullable();
            $table->string('error_code', 100)->nullable()->index();
            $table->uuid('correlation_id')->nullable()->index();
            $table->string('exception_class')->nullable();
            $table->longText('exception_message')->nullable();
            $table->longText('stack_trace')->nullable();
            $table->json('context')->nullable();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->timestamp('created_at')->useCurrent()->index();
            $table->index(['severity', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('system_logs');
        Schema::table('email_logs', fn (Blueprint $table) => $table->dropColumn('provider_response'));
        Schema::table('audit_logs', fn (Blueprint $table) => $table->dropColumn(['status', 'metadata', 'correlation_id']));
    }
};
