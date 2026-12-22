<?php

namespace App\Console\Commands;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Console\Command;

class SetupCmsPermission extends Command
{
    protected $signature = 'cms:setup-permission';

    protected $description = 'Create CMS page permission and assign it to the admin role';

    public function handle(): int
    {
        $permission = Permission::firstOrCreate(
            ['name' => 'cms:pages'],
            [
                'display_name' => 'Manage CMS Pages',
                'module' => 'CMS',
                'description' => 'Create, update, publish and delete CMS pages and sections.',
                'is_system' => true,
            ]
        );

        $adminRole = Role::where('name', 'super-admin')->first();

        if (! $adminRole) {
            $this->error('Admin role was not found.');

            return self::FAILURE;
        }

        // Attach only this permission; preserve all existing permissions.
        $adminRole->permissions()->syncWithoutDetaching([
            $permission->id,
        ]);

        $this->info('CMS permission created and assigned to the admin role successfully.');

        return self::SUCCESS;
    }
}
