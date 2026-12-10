<?php

namespace Database\Seeders;

use App\Services\RbacBootstrapService;
use Illuminate\Database\Seeder;

class RbacSeeder extends Seeder
{
    /**
     * Run the RBAC seeds.
     */
    public function run(): void
    {
        RbacBootstrapService::seed(
            syncRoleDefaults: true,
            consoleLogger: fn (string $message) => $this->command?->info($message)
        );
    }
}
