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

Set `ADMIN_DEFAULT_PASSWORD` to a private value of at least 16 characters before seeding. Email verification and password-reset emails also require real `MAIL_*` settings in `.env`; the example Mailtrap credentials are placeholders. With the default database queue, run `php artisan queue:work` in a separate terminal alongside `php artisan serve`.

The default database seeders create the location reference data, RBAC defaults, two scheme phases, and CMS defaults. The repository does not include an electricity-consumer dataset. It deliberately excludes the fictional `ElectricityConsumerSeeder` from default seeding; import an authorized provider export before real eligibility lookups and application submissions can succeed. The four legacy `tbl_*` location tables are created only when absent, and their existing rows are preserved by the idempotent seeder.

On an existing database, run only additive migrations and seeds; do not use `migrate:fresh`, `db:wipe`, or truncate tables.

The PHPUnit suite uses a separate in-memory SQLite database and does not connect to your application database. Enable PDO SQLite in the PHP CLI configuration before running tests.
