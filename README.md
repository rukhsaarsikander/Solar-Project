# Punjab Solar Scheme Portal

This repository contains a Laravel API in `backend` and the web client in `frontend`.

## Backend installation

Install PHP 8.5, Composer 2, Node.js 22.13+ with npm, and MySQL 8+ or MariaDB 10.11+. Enable PHP's PDO MySQL, GD and OpenSSL extensions. Enable PDO SQLite, DOM and XML for the Laravel test suite. Composer checks the remaining extensions required by the lockfile. PHP 8.5 and Node.js 22 were used for verification.

From the repository root in PowerShell:

```powershell
Set-Location .\backend
composer install
composer check-platform-reqs
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

For MySQL/MariaDB, create an empty database, for example:

```sql
CREATE DATABASE punjab_solar_scheme CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Edit `.env` and set `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` for that database. Before seeding, set a private `ADMIN_DEFAULT_PASSWORD` of at least 16 characters and, if desired, `ADMIN_DEFAULT_EMAIL` and `ADMIN_DEFAULT_PHONE`. Do not commit `.env` or use development credentials on a public server.

Keep `APP_URL=http://localhost:8000` and `FRONTEND_URL=http://localhost:5173` for the commands below. The template uses `MAIL_MAILER=log` for local setup. For email delivery, switch to `MAIL_MAILER=smtp` and configure your own SMTP host, port, credentials, scheme and sender address.

For a new installation, run these commands from `backend`. Generate the application key once and keep it private.

```powershell
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
php artisan serve --host=localhost --port=8000
```

In a second terminal from the repository root, start the database queue worker to process verification mail and other queued work.

```powershell
Set-Location .\backend
php artisan queue:work
```

## Frontend

In a third terminal from the repository root:

```powershell
Set-Location .\frontend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm ci
npm run dev -- --host localhost --port 5173 --strictPort
```

Open http://localhost:5173 and sign in with the Super Admin email and password you set in the backend environment. The API is available at http://localhost:8000.

## Database and seed data

All Laravel application tables have migrations. The location migration creates `tbl_province`, `tbl_division`, `tbl_district`, and `tbl_tehsil` only when each table is absent. Its seeder contains the reference records exported from the configured database and uses insert-if-absent behavior, so existing rows are not replaced. Other existing migrations create the Laravel authentication, RBAC, CMS, phase, consumer, application, cache, and queue tables.

The default seed order is locations, Punjab district geometry, RBAC roles and permissions with the bootstrap Super Admin, scheme phases, CMS defaults, two-factor settings and security settings. Homepage content is also initialized by the CMS migrations. Re-running `php artisan db:seed` preserves existing website settings and avoids duplicate reference records.

The repository does not include an electricity-company consumer dataset. `electricity_consumers` is created but is not populated by the default seeder; `ElectricityConsumerSeeder` contains fictional test/demo data and must not be used as live eligibility data. Import a verified, authorized provider dataset separately before real consumer lookups and application submissions can succeed.

For an existing database, use `php artisan migrate --seed`; do not use `migrate:fresh`, `db:wipe`, or truncate tables.

For a demonstration database only, optionally populate fictional electricity consumers, a sample WAPDA hierarchy and dummy solar inventory:

```powershell
php artisan db:seed --class=ElectricityConsumerSeeder
php artisan db:seed --class=SampleWapdaDistributionSeeder
php artisan db:seed --class=DummySolarSystemInventorySeeder
```

Real application processing requires authorized consumer data and feeder configuration. Real installations require verified solar inventory, seat allocations and DCO district assignments.

## Verification and sharing

Run `php artisan test` from `backend`. From `frontend`, run `npm run lint` and `npm run build`. The production client is written to `frontend/dist`.

Share the source, migrations, seeders, dependency lockfiles and environment templates. Keep local environment files, keys, database dumps, uploads and credentials out of Git. Supply any real SMTP or database credentials privately on the target computer.

See [backend/README.md](backend/README.md) for backend-specific setup notes.
