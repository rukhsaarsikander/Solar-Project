<?php
use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void
    {
        Schema::table('roles', fn (Blueprint $table) => $table->string('guard_name')->default('web')->after('name'));
        Schema::table('permissions', fn (Blueprint $table) => $table->string('guard_name')->default('web')->after('name'));
        Schema::table('role_user', fn (Blueprint $table) => $table->string('model_type')->default(User::class)->after('user_id')->index());
        Schema::create('model_has_permissions', function (Blueprint $table) {
            $table->foreignId('permission_id')->constrained('permissions')->cascadeOnDelete();
            $table->unsignedBigInteger('user_id');
            $table->string('model_type');
            $table->primary(['permission_id', 'user_id', 'model_type'], 'model_has_permissions_primary');
            $table->index(['user_id', 'model_type'], 'model_has_permissions_model_index');
        });
        DB::table('roles')->update(['guard_name' => 'web']);
        DB::table('permissions')->update(['guard_name' => 'web']);
        DB::table('role_user')->update(['model_type' => User::class]);
    }
    public function down(): void
    {
        Schema::dropIfExists('model_has_permissions');
        Schema::table('role_user', fn (Blueprint $table) => $table->dropColumn('model_type'));
        Schema::table('permissions', fn (Blueprint $table) => $table->dropColumn('guard_name'));
        Schema::table('roles', fn (Blueprint $table) => $table->dropColumn('guard_name'));
    }
};
