# Punjab Solar Scheme Portal

This repository contains a Laravel API in `backend` and the web client in `frontend`.

## Backend installation

Requirements: PHP 8.3 or later, Composer, Node.js 20.19+ or 22.12+ with npm, and MySQL 8+ or MariaDB 10.11+ (or SQLite with PDO SQLite enabled for local development).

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

Edit `.env` and set `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` for that database. Before seeding, set a private `ADMIN_DEFAULT_PASSWORD` of at least 16 characters and, if desired, `ADMIN_DEFAULT_EMAIL` and `ADMIN_DEFAULT_PHONE`. Do not commit `.env` or use development credentials on a public server.

Email verification and password-reset emails require a working mail transport. Configure the `MAIL_MAILER`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS`, and `MAIL_FROM_NAME` values in `.env`; the example Mailtrap values are placeholders. Since the default queue uses the database, run a worker in another backend terminal:

```powershell
Set-Location .\backend
php artisan queue:work
```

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

The repository does not include an electricity-company consumer dataset. `electricity_consumers` is created but is not populated by the default seeder; `ElectricityConsumerSeeder` contains fictional test/demo data and must not be used as live eligibility data. Import a verified, authorized provider dataset separately before real consumer lookups and application submissions can succeed.

For an existing database, use `php artisan migrate --seed`; do not use `migrate:fresh`, `db:wipe`, or truncate tables.

See [backend/README.md](backend/README.md) for backend-specific setup notes.
