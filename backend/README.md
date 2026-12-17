# Punjab Solar Scheme Portal — setup guide

This repository contains a Laravel 13 API in `backend` and a React/Vite client in `frontend`.

## Requirements

- PHP 8.3 or newer with `pdo_mysql`, `mbstring`, `openssl`, `fileinfo`, `gd`, and `intl`
- Composer 2
- MySQL 8 or a compatible recent MySQL release
- Node.js 20.19+ or 22.12+ and npm (required by Vite 8)

## 1. Install and configure the backend

From the repository root in PowerShell:

```powershell
Set-Location .\backend
composer install
Copy-Item .env.example .env
php artisan key:generate
```

Create an empty MySQL database. The name below is only an example:

```sql
CREATE DATABASE punjab_solar_scheme
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
```

Edit `backend/.env` and set the connection values for that database:

```dotenv
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=punjab_solar_scheme
DB_USERNAME=your_mysql_user
DB_PASSWORD=your_mysql_password
```

Before seeding, set a private bootstrap administrator password containing at least 16 characters. Never commit this value or `.env`:

```dotenv
ADMIN_DEFAULT_EMAIL=your-supervisor-admin@example.com
ADMIN_DEFAULT_PASSWORD=replace-with-a-private-16-plus-character-password
ADMIN_DEFAULT_PHONE=03000000000
```

Create all tables and required initial records:

```powershell
php artisan config:clear
php artisan migrate --seed
php artisan storage:link
```

The seed is safe to run again. It installs 382 location records, RBAC defaults, one bootstrap administrator, scheme phases, CMS defaults, and the initial disabled 2FA setting. It intentionally excludes fictional electricity-consumer records. Import an authorized provider dataset before using real eligibility lookups.

For an existing installation, use `php artisan migrate --seed`; do not use `migrate:fresh`, `db:wipe`, or table truncation because those operations destroy data.

## 2. Configure Mailtrap and the queue

Create an Email Testing sandbox in Mailtrap and copy its SMTP credentials into `.env`:

```dotenv
MAIL_MAILER=smtp
MAIL_SCHEME=null
MAIL_HOST=sandbox.smtp.mailtrap.io
MAIL_PORT=2525
MAIL_USERNAME=your-mailtrap-username
MAIL_PASSWORD=your-mailtrap-password
MAIL_FROM_ADDRESS=no-reply@punjabsolar.test
MAIL_FROM_NAME="Punjab Solar Scheme Portal"
QUEUE_CONNECTION=database
```

Laravel 13 uses `MAIL_SCHEME`; `null` on port 2525 allows automatic STARTTLS. After changing `.env`, run `php artisan config:clear` and restart long-running workers.

Start the API and queue worker in separate PowerShell terminals:

```powershell
Set-Location .\backend
php artisan serve
```

```powershell
Set-Location .\backend
php artisan queue:work database --tries=3 --timeout=90
```

In production, run the queue worker under a process manager so it restarts after deployment or failure.

## 3. Install and run the frontend

From the repository root in another terminal:

```powershell
Set-Location .\frontend
npm ci
npm run dev
```

The default client URL is `http://localhost:5173`; `.env.example` configures `FRONTEND_URL` accordingly. If either server uses another origin, update `FRONTEND_URL`, `APP_URL`, and the frontend API configuration, then clear Laravel's configuration cache.

For a production frontend check:

```powershell
npm run lint
npm run build
```

## 4. Tests and troubleshooting

The Laravel tests use their own SQLite test database configured in `phpunit.xml`; they do not use the MySQL database from `.env`.

```powershell
Set-Location .\backend
php artisan test
php artisan migrate:status
php artisan queue:failed
```

If uploads cannot be served, rerun `php artisan storage:link` and ensure the web-server account can write to `storage` and `bootstrap/cache`. On Windows development machines, the current user normally already has the required access.
