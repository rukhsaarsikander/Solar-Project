<?php
namespace App\Console\Commands;

use App\Services\LaravelFileLogImporter;
use Illuminate\Console\Command;

class ImportSystemLogs extends Command
{
    protected $signature='system-logs:import {--path= : Optional Laravel log file path}';
    protected $description='Import real warning-and-higher Laravel file entries into structured system logs';
    public function handle(LaravelFileLogImporter $importer): int
    {
        $count=$importer->import($this->option('path') ?: null);
        $this->info("Imported {$count} new structured system log entries.");
        return self::SUCCESS;
    }
}
