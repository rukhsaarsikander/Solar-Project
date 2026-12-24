<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $roleId = DB::table('roles')->where('name', 'district-manager')->value('id');
        $permissionId = DB::table('permissions')->where('name', 'applications:read')->value('id');
        if ($roleId && $permissionId) {
            DB::table('role_permission')->updateOrInsert(['permission_id' => $permissionId, 'role_id' => $roleId]);
        }
    }

    public function down(): void
    {
        $roleId = DB::table('roles')->where('name', 'district-manager')->value('id');
        $permissionId = DB::table('permissions')->where('name', 'applications:read')->value('id');
        if ($roleId && $permissionId) {
            DB::table('role_permission')->where('permission_id', $permissionId)->where('role_id', $roleId)->delete();
        }
    }
};
