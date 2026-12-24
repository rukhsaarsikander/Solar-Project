<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (! Schema::hasTable('district_manager_assignments')) {
            return;
        }

        $managers = DB::table('users')
            ->join('role_user', 'role_user.user_id', '=', 'users.id')
            ->join('roles', 'roles.id', '=', 'role_user.role_id')
            ->where('roles.name', 'district-manager')
            ->whereNotNull('users.district_id')
            ->select('users.id as manager_id', 'users.district_id')
            ->get();

        foreach ($managers as $manager) {
            $alreadyAssigned = DB::table('district_manager_assignments')
                ->where('manager_id', $manager->manager_id)
                ->where('is_active', true)
                ->exists();

            if (! $alreadyAssigned) {
                DB::table('district_manager_assignments')->insert([
                    'district_id' => $manager->district_id,
                    'manager_id' => $manager->manager_id,
                    'assigned_by' => null,
                    'assigned_at' => now(),
                    'ended_at' => null,
                    'is_active' => true,
                    'remarks' => 'Backfilled from the existing user district assignment.',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }

    public function down(): void
    {
        DB::table('district_manager_assignments')
            ->where('remarks', 'Backfilled from the existing user district assignment.')
            ->delete();
    }
};
