# Laravel backend

The backend is part of the [Punjab Solar Scheme Portal](../README.md) repository. The root README contains the full clone, database, migration, seeding, and frontend setup instructions.

## Local API setup

From the repository root in PowerShell:

```powershell
Set-Location .\backend
composer install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Configure the database and a private `ADMIN_DEFAULT_PASSWORD` in `.env`, then run:

```powershell
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
php artisan serve
```

The default database seeders create the location reference data, RBAC defaults, two scheme phases, and CMS defaults. They deliberately do not load the fictional electricity-consumer fixtures; use an authorized provider export for live eligibility lookups. The four legacy `tbl_*` location tables are created only when absent, and their existing rows are preserved by the idempotent seeder.

On an existing database, run only additive migrations and seeds; do not use `migrate:fresh`, `db:wipe`, or truncate tables.
