<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('roles', function (Blueprint $table) {
            $table->dropUnique('roles_name_unique');
            $table->index('name', 'roles_name_index');
            $table->softDeletes()->after('updated_at');
        });

        Schema::table('permissions', function (Blueprint $table) {
            $table->dropUnique('permissions_name_unique');
            $table->index('name', 'permissions_name_index');
            $table->softDeletes()->after('updated_at');
        });
    }

    public function down(): void
    {
        Schema::table('roles', function (Blueprint $table) {
            $table->dropSoftDeletes();
            $table->dropIndex('roles_name_index');
            $table->unique('name', 'roles_name_unique');
        });

        Schema::table('permissions', function (Blueprint $table) {
            $table->dropSoftDeletes();
            $table->dropIndex('permissions_name_index');
            $table->unique('name', 'permissions_name_unique');
        });
    }
};
