# Punjab Solar Scheme Portal

This repository contains a Laravel API in `backend` and the web client in `frontend`.

## Backend installation

Requirements: PHP 8.3 or later, Composer, and MySQL 8+ or MariaDB 10.11+ (or SQLite with PDO SQLite enabled for local development).

From the repository root in PowerShell:

```powershell
Set-Location .\backend
composer install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

For MySQL/MariaDB, create an empty database, for example:

```sql
CREATE DATABASE job_portal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Edit `.env` and set `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` for that database. Before seeding, also set a private `ADMIN_DEFAULT_PASSWORD` and, if desired, `ADMIN_DEFAULT_EMAIL` and `ADMIN_DEFAULT_PHONE`. Do not commit `.env` or use development credentials on a public server.

Then, from `backend`:

```powershell
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
php artisan serve
```

The API is available at `http://localhost:8000`. For SQLite instead, keep `DB_CONNECTION=sqlite` and create `database\database.sqlite` in the backend folder if it does not exist before running migrations.

## Frontend

In a second terminal from the repository root:

```powershell
Set-Location .\frontend
npm install
npm run dev
```

## Database and seed data

All Laravel application tables have migrations. The location migration creates `tbl_province`, `tbl_division`, `tbl_district`, and `tbl_tehsil` only when each table is absent. Its seeder contains the reference records exported from the configured database and uses insert-if-absent behavior, so existing rows are not replaced. Other existing migrations create the Laravel authentication, RBAC, CMS, phase, consumer, application, cache, and queue tables.

The default seed order is locations, RBAC roles/permissions and bootstrap administrator, scheme phases, and CMS defaults. Homepage content is also initialized by the existing CMS migrations. Re-running `php artisan db:seed` does not duplicate location records or overwrite existing website settings.

The repository does not contain an authoritative electricity-company consumer export. `electricity_consumers` is created but is not populated by the default seeder; the existing `ElectricityConsumerSeeder` is fictional test/demo data and should not be used as live eligibility data. A verified, authorized consumer dataset must be imported separately before real consumer lookups and application submissions can succeed.

For an existing database, use `php artisan migrate --seed`; do not use `migrate:fresh`, `db:wipe`, or truncate tables.

See [backend/README.md](backend/README.md) for backend-specific setup notes.
