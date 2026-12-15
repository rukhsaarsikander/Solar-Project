# Punjab Solar Scheme Portal Project Guide

This guide describes the Punjab Solar Scheme portal features currently implemented in this workspace, including the CMS, English/Urdu support, account verification, solar applications, and administration. It explains how the pieces work, which existing libraries they use, and where to find the code.

## 1. What the project does

This repository contains the Punjab Solar Scheme website and its account/admin portal. Visitors can view the public solar-scheme website in English or Urdu. Users can register, verify their email, sign in, manage their contact/location/profile details, recover their passwords, submit eligible solar scheme applications, and track their application status. Authorized administrators can manage users, roles, CMS-managed public content, scheme phases, and submitted applications through the role-based permission system.

The CMS manages public website content, not the React component layout or every portal screen. Job listing, job application, and employer/recruiter workflows are not implemented in the source covered by this guide.

## 2. Architecture at a glance

```text
Browser
  React + React Router + Tailwind CSS
      |-- Public home page reads published CMS content
      |-- Applicant dashboard looks up eligibility and tracks applications
      |-- Shared English/Urdu language state
      |
      | Axios requests (/api/...)
      v
  Laravel API + Sanctum authentication
      |-- CMS pages, sections, FAQs, announcements, website settings
      |-- Signed email verification and password-reset mail
      |-- Solar phases, consumer eligibility, applications, and admin review
      +-- Database: users, roles, permissions, activity logs, scheme records
      +-- Public image files via Laravel Storage
      +-- CAPTCHA generation and validation
      +-- Email transport for verification and password resets
```

The project is split into two independently runnable applications:

| Part | Main technologies | Main directory |
|---|---|---|
| Frontend | React 19, React Router 7, Vite 8, Tailwind CSS 4, Axios, lucide-react | [`frontend/`](frontend/) |
| Backend | PHP 8.3+, Laravel 13, Laravel Sanctum, Mews CAPTCHA | [`backend/`](backend/) |

## 3. Frontend features and logic

### Routing and authentication state

| Feature | How it works | Main files |
|---|---|---|
| Client-side routes | React Router defines the public homepage, auth pages, email verification, solar application, and protected user/admin pages. | [`App.jsx`](frontend/src/App.jsx) |
| Authentication context | `AuthContext` loads the current user, performs login/register/logout requests, and exposes role/permission helpers. | [`AuthContext.jsx`](frontend/src/context/AuthContext.jsx) |
| Shared language state | `LanguageProvider` stores `en`/`ur` in local storage, updates the document's `lang` and `dir`, and is shared by the public homepage and authentication screens. | [`LanguageContext.jsx`](frontend/src/context/LanguageContext.jsx), [`LanguageSwitcher.jsx`](frontend/src/components/LanguageSwitcher.jsx) |
| Protected pages | `ProtectedRoute` requires a signed-in user; `GuestRoute` redirects signed-in users; `PermissionRoute` checks the user's permissions before rendering admin modules. | [`ProtectedRoute.jsx`](frontend/src/components/ProtectedRoute.jsx) |
| API client | Axios uses `VITE_API_BASE_URL` (defaults to `http://localhost:8000`), includes credentials and XSRF headers, and attaches the Sanctum token from local storage. Unauthorized responses clear local auth state. | [`api.js`](frontend/src/servicess/api.js) |
| Notifications | A React context provides success, error, and informational toast messages with automatic dismissal. | [`ToastContext.jsx`](frontend/src/context/ToastContext.jsx), [`ToastContainer.jsx`](frontend/src/components/ToastContainer.jsx) |

The frontend stores the API token under the local-storage key `jp_auth_token`. The API client sends it as a bearer token. Login and registration also request Laravel's Sanctum CSRF cookie before submitting.

### Pages available in the app

| Page | Functionality | Main files |
|---|---|---|
| Public homepage (`/`) | Solar landing page; loads published CMS text, sections, FAQs, announcements, and settings, with local bilingual fallbacks. | [`Home.jsx`](frontend/src/pages/Home.jsx), [`solarCmsFallback.js`](frontend/src/content/solarCmsFallback.js), [`landing/`](frontend/src/components/landing/) |
| Sign in (`/login`) | Email/password sign-in with CAPTCHA. On success, users go to their requested page or to `/dashboard` or `/admin` depending on role. | [`Login.jsx`](frontend/src/pages/Login.jsx), [`useCaptcha.js`](frontend/src/hooks/useCaptcha.js) |
| Registration (`/register`) | Collects name, email, phone, password, country/region, addresses, and CAPTCHA. On success, the user is shown the verification step; no auth token is issued until the email is verified. | [`Register.jsx`](frontend/src/pages/Register.jsx), [`LocationFields.jsx`](frontend/src/components/LocationFields.jsx) |
| Verify email (`/verify-email`) | Shows instructions and lets the user resend a verification message. Signed email links are processed at `/verify-email/:id/:hash`. | [`VerifyEmail.jsx`](frontend/src/pages/VerifyEmail.jsx) |
| Forgot password (`/forgot-password`) | Submits an email address and displays a generic confirmation so the page does not reveal whether the account exists. | [`ForgotPassword.jsx`](frontend/src/pages/ForgotPassword.jsx) |
| Reset password (`/reset-password`) | Reads email and token from the email link's query string, then submits a new password and confirmation. | [`ResetPassword.jsx`](frontend/src/pages/ResetPassword.jsx) |
| User dashboard (`/dashboard`) | Shows application status, scheme phase and next steps, and provides access to the application workflow. | [`UserDashboard.jsx`](frontend/src/pages/UserDashboard.jsx) |
| Solar application (`/apply`) | Checks the bill reference against the consumer dataset, displays eligibility results, and submits an undertaking-backed application for an active phase. | [`SolarApplication.jsx`](frontend/src/pages/SolarApplication.jsx) |
| Profile (`/profile`) | Shows profile readiness, location, account status/roles, checklist, and recent activity. Includes profile details and change-password forms. | [`Profile.jsx`](frontend/src/pages/Profile.jsx) |
| Admin dashboard (`/admin`) | Admin portal navigation and summary for user, phase, application, and CMS administration. | [`AdminDashboard.jsx`](frontend/src/pages/admin/AdminDashboard.jsx) |
| Scheme phases (`/admin/phases`) | Create/edit phases, activate or deactivate them, and view their applications. | [`PhaseManagement.jsx`](frontend/src/pages/admin/PhaseManagement.jsx) |
| Application management (`/admin/applications`) | Search/filter applications, inspect eligibility and consumer details, and approve/reject with admin remarks. | [`ApplicationManagement.jsx`](frontend/src/pages/admin/ApplicationManagement.jsx) |
| User management (`/admin/users`) | Search/filter/paginate accounts; create, edit, activate/disable, assign roles, and delete users according to permissions. Prevents the admin from disabling or deleting their own account in the UI. | [`UserManagement.jsx`](frontend/src/pages/admin/UserManagement.jsx) |
| Role management (`/admin/roles`) | Search, create, update, and delete custom roles and select permissions for each role. | [`RoleManagement.jsx`](frontend/src/pages/admin/RoleManagement.jsx) |
| CMS pages and sections (`/admin/cms/pages`) | Create/edit/delete pages, publish/unpublish them, and manage bilingual, ordered, active/inactive sections and images. | [`CmsPages.jsx`](frontend/src/pages/admin/CmsPages.jsx), [`CmsPageSections.jsx`](frontend/src/pages/admin/CmsPageSections.jsx) |
| CMS entries and settings | Manage bilingual FAQs, announcements, logos, site identity, navigation labels, and contact/footer details. | [`CmsEntries.jsx`](frontend/src/pages/admin/CmsEntries.jsx), [`CmsSettings.jsx`](frontend/src/pages/admin/CmsSettings.jsx) |

**Current admin navigation:** the admin dashboard and sidebar include User Management, Scheme Phases, Solar Applications, CMS Pages, FAQs, Announcements, and Website Settings. The Role Management route still exists in `App.jsx` and is permission-protected, but is not shown in the sidebar. The `PermissionManagement.jsx` UI file still exists in the source, but is currently not imported or routed by `App.jsx`. Permission-management API endpoints remain in the backend.

### English and Urdu language support

- [`LanguageContext.jsx`](frontend/src/context/LanguageContext.jsx) is the single frontend language state. It uses the local-storage key `jp_portal_language`; choosing Urdu sets `<html lang="ur" dir="rtl">`, and English sets `<html lang="en" dir="ltr">`.
- [`LanguageSwitcher.jsx`](frontend/src/components/LanguageSwitcher.jsx) is reused in the public navigation and authentication shell. Language changes are React state updates, so the current page changes without a reload and the value survives route navigation.
- [`authTranslations.js`](frontend/src/content/authTranslations.js) contains English and Urdu authentication copy, labels, placeholders, client-side validation text, and mappings for known backend errors. Existing login, registration, forgot-password, reset-password, CAPTCHA, address, and location form behavior is retained.
- [`AuthShell.jsx`](frontend/src/components/AuthShell.jsx) provides the solar-branded authentication layout and responsive/RTL styling. The existing page components are localized in place; no parallel authentication routes or language library were added.
- Backend-provided province, division, district, and tehsil names currently come from the existing location API in English. The form labels and country choices are localized; the geographic reference data itself has not been translated.

### Public homepage and CMS content

- The homepage requests `GET /api/public/pages/home`, `/api/public/faqs`, `/api/public/announcements`, and `/api/public/settings` through the existing Axios helper in [`api.js`](frontend/src/servicess/api.js).
- The existing `SolarNavbar`, `HeroSection`, `AboutSection`, `ConsumersSection`, `WebPortalSection`, `FaqSection`, and `SolarFooter` retain their layout and styling. Their editable headings, descriptions, structured text, images, FAQs, announcements, and settings are populated from CMS data.
- The starter `home` page uses section keys `hero`, `about`, `consumers`, `portal`, and `faq`; React maps those keys to the existing landing-page components. CMS section data is stored in the `data_en`/`data_ur` JSON fields.
- The frontend selects the requested `_en` or `_ur` value. [`solarCmsFallback.js`](frontend/src/content/solarCmsFallback.js) provides bilingual starter fallbacks if content is unavailable; when a CMS item has English text but no Urdu translation, the Urdu view does not silently substitute that English text.
- The homepage shows a loading message and a partial-content warning if one or more requests fail. Its component layout remains code-defined; the CMS edits content and section data rather than creating arbitrary React layouts.
- Content is fetched when the homepage loads. An administrator's saved edits appear the next time the public page loads or is refreshed; there is no real-time push/polling layer.

Login, registration, forgot-password, reset-password, and email-verification screens are localized in English and Urdu. Dashboard and scheme/application screens have bilingual labels and feedback; the verification email itself is currently an English-language HTML email.

### Registration and form behavior

- Shared inputs and validation-error rendering live in [`FormFields.jsx`](frontend/src/components/FormFields.jsx).
- Phone fields accept numeric characters only and cap input at 11 digits. The backend applies the same digit/length rule; see [`AuthController.php`](backend/app/Http/Controllers/AuthController.php), [`ProfileController.php`](backend/app/Http/Controllers/ProfileController.php), and [`AdminUserController.php`](backend/app/Http/Controllers/Admin/AdminUserController.php).
- Registration includes the checkbox “Permanent address is the same as current address.” When checked, the permanent address copies and tracks the current address, and its field is disabled; unchecking allows a separate address. This is client-side form behavior in [`Register.jsx`](frontend/src/pages/Register.jsx).
- Changing the selected country/province/division/district resets dependent region selections, preventing stale location IDs. The shared helper is [`locationHelpers.js`](frontend/src/utils/locationHelpers.js).
- Password fields use browser password inputs and are validated again by the API (minimum length and confirmation).
- Successful registration does not log the user in. It displays the verification state and links to the email-verification screen; a verified email is required before login and protected API access.

### Email verification

- On registration Laravel sends its standard `Registered` event, which triggers the `VerifyEmail` notification. The notification is customized in [`AppServiceProvider.php`](backend/app/Providers/AppServiceProvider.php) to use a signed frontend URL and [`EmailVerificationMail.php`](backend/app/Mail/EmailVerificationMail.php) with [`verify-email.blade.php`](backend/resources/views/emails/verify-email.blade.php).
- The verification route is signed and throttled. The verification page calls the API with the signed URL parameters, shows success/error feedback, and directs the user to sign in. Links expire after 60 minutes by default, using Laravel's `auth.verification.expire` setting when configured.
- Login returns `EMAIL_NOT_VERIFIED` for an unverified account. Resend is available from the verification page; the API does not reveal whether an unknown email has an account. Registration reports whether the initial email was sent, and a mail transport failure is logged and can be recovered by resending.
- Verification state is stored in the user's `email_verified_at` field. Successful verification fires Laravel's `Verified` event and is recorded in the activity log.

### Location selection

[`LocationFields.jsx`](frontend/src/components/LocationFields.jsx) loads province, division, district, and tehsil options from the API. Pakistan selections cascade through those levels; other countries show the country field without those Pakistan-specific selects. The requests use Laravel endpoints described in the API section.

### Shared UI and styling

- [`AuthShell.jsx`](frontend/src/components/AuthShell.jsx) provides the common layout for auth pages.
- [`DashboardLayout.jsx`](frontend/src/components/DashboardLayout.jsx) provides role-specific dashboard navigation, the signed-in user summary, responsive sidebar, and sign-out action.
- [`CaptchaField.jsx`](frontend/src/components/CaptchaField.jsx), [`Pagination.jsx`](frontend/src/components/Pagination.jsx), and [`ConfirmModal.jsx`](frontend/src/components/ConfirmModal.jsx) are reusable controls.
- Tailwind CSS is loaded from [`index.css`](frontend/src/index.css); Vite configures React and Tailwind in [`vite.config.js`](frontend/vite.config.js).
- Icons are from `lucide-react`.

## 4. Backend features and logic

### Authentication and account management

[`AuthController.php`](backend/app/Http/Controllers/AuthController.php) handles registration, login, logout, current-user details, email verification/resend, and password reset:

1. Registration validates fields, verifies CAPTCHA, normalizes location IDs, creates an active unverified user, assigns the standard user role, and sends a signed verification email. It returns no login token.
2. Login verifies CAPTCHA, the password hash, account status, and email verification. Only verified, active users receive a Sanctum token.
3. Email verification validates the signed URL, marks the account verified, and provides a throttled resend endpoint. The frontend verification screen can initiate a resend for a supplied email address.
4. Logout deletes the current Sanctum personal access token and invalidates the session when present.
5. `/api/user` returns the authenticated user, including roles, permissions, and location names.

The [`User`](backend/app/Models/User.php) model uses Laravel's `Authenticatable`, `HasApiTokens`, and `Notifiable` features. Passwords are hashed through the model's `hashed` cast. The model also calculates roles/permissions and builds the standard auth response payload.

### CAPTCHA

- The frontend [`useCaptcha.js`](frontend/src/hooks/useCaptcha.js) fetches and refreshes challenges; [`CaptchaField.jsx`](frontend/src/components/CaptchaField.jsx) renders them.
- The backend [`CaptchaController.php`](backend/app/Http/Controllers/CaptchaController.php) uses `mews/captcha` to create uncached challenge responses with no-cache headers.
- Registration and login validate the challenge in `AuthController`. CAPTCHA can be disabled through the `CAPTCHA_DISABLE` environment setting in [`config/captcha.php`](backend/config/captcha.php).

### Profile and password changes

[`ProfileController.php`](backend/app/Http/Controllers/ProfileController.php) provides:

- Profile overview, including a completion percentage/checklist and the six most recent account-activity records.
- Profile updates with unique email-preserving phone validation and shared country/location validation.
- Authenticated password changes that verify the current password and require a confirmed, different new password.

These endpoints require Sanctum authentication, an active account, and the relevant `dashboard:view` or `profile:update` permission.

### Password reset by email

The reset flow is implemented by `AuthController`, [`PasswordResetMail.php`](backend/app/Mail/PasswordResetMail.php), and [`password-reset.blade.php`](backend/resources/views/emails/password-reset.blade.php):

1. The forgot-password endpoint validates an email and looks for a matching user.
2. For a matching account, it generates a random token, stores only a hash in `password_reset_tokens`, and emails a frontend reset link.
3. The response is generic for both existing and unknown emails. The reset token is no longer returned to the browser.
4. The reset endpoint verifies the token hash and expiry (60 minutes by default), updates the password, deletes the reset token, and revokes existing Sanctum tokens.

Outgoing email requires working mail transport settings in the backend `.env`. The example file [`backend/.env.example`](backend/.env.example) includes Gmail SMTP settings; use a Google App Password, not a regular Gmail password. Set `FRONTEND_URL` to the URL where the React app is running/deployed.

### Solar scheme phases and applications

- [`SchemePhase`](backend/app/Models/SchemePhase.php), [`ElectricityConsumer`](backend/app/Models/ElectricityConsumer.php), and [`SolarApplication`](backend/app/Models/SolarApplication.php) represent phases, electricity-bill consumer records, and submitted applications. The application stores its applicant, phase, consumer, status, accepted undertaking, eligibility snapshot, submission time, reviewer, and review remarks.
- The signed-in applicant chooses an active phase and submits a bill reference number. [`ElectricityConsumerController.php`](backend/app/Http/Controllers/ElectricityConsumerController.php) looks up the consumer; [`EligibilityService.php`](backend/app/Services/EligibilityService.php) applies consistent checks: at most 200 monthly units, at most 2 kW sanctioned load, no defective meter, at most three late payments, and no electricity-theft or multiple-meter flags.
- Lookup returns the consumer details, eligibility checks/reasons, and any active/approved existing application. The response currently marks consumer records as mock data (`is_mock_data: true`); the seeded records are demonstration data, not a live utility-company integration.
- [`SolarApplicationController.php`](backend/app/Http/Controllers/SolarApplicationController.php) rechecks eligibility and phase activity server-side inside a database transaction before creating an `In Process` application. It blocks an active/approved application for the same bill reference, and an applicant's second active/approved application in the same phase. Applicants can list only their own applications and cannot view another user's application.
- Administrators manage active phases and review submitted applications through [`SchemePhaseController.php`](backend/app/Http/Controllers/Admin/SchemePhaseController.php) and [`AdminApplicationController.php`](backend/app/Http/Controllers/Admin/AdminApplicationController.php). Application statuses are `In Process`, `Approved`, and `Rejected`; reviewers and timestamps are retained and changes are activity-logged.
- Access is enforced by backend permissions: `phases:manage`, `applications:read`, and `applications:review`. Frontend route guards provide navigation UX but do not replace backend authorization.

### User, role, and permission administration

| Module | Logic | Main files |
|---|---|---|
| User management API | Search by name/email/phone, filter by role/status, paginate, create/update, toggle active state, delete. Self-disable/self-delete and removing the admin's own admin role are blocked. Disabling users revokes tokens. | [`AdminUserController.php`](backend/app/Http/Controllers/Admin/AdminUserController.php) |
| Role management API | List/search roles, create/update custom roles, sync role permissions, delete custom roles. System roles cannot be deleted. | [`AdminRoleController.php`](backend/app/Http/Controllers/Admin/AdminRoleController.php) |
| Permission management API | List/filter permissions, return a role-permission matrix, create/update/delete custom permissions, assign permissions to roles. System permissions cannot be deleted. | [`AdminPermissionController.php`](backend/app/Http/Controllers/Admin/AdminPermissionController.php) |
| RBAC bootstrap | Defines core permissions and system roles, assigns defaults, backfills users without a role, and initializes an admin if needed. | [`RbacBootstrapService.php`](backend/app/Services/RbacBootstrapService.php), [`AppServiceProvider.php`](backend/app/Providers/AppServiceProvider.php), [`RbacSeeder.php`](backend/database/seeders/RbacSeeder.php) |

`User`, `Role`, and `Permission` models implement many-to-many role/permission relationships. `User::hasPermission()` checks permissions granted through all assigned roles. The default standard user role receives dashboard/profile permissions; the admin role receives the core permissions.

### Admin metrics

`GET /api/admin/metrics` calculates user counts, new users over the last seven days, role/permission counts, role distribution, and recent activity. It is implemented in [`AdminDashboardController.php`](backend/app/Http/Controllers/Admin/AdminDashboardController.php). The current admin dashboard presents navigation cards for the admin modules; it does not currently request or display those metrics.

### CMS content management

- The CMS uses the existing Laravel application and database. [`CmsPage`](backend/app/Models/CmsPage.php) has many [`CmsPageSection`](backend/app/Models/CmsPageSection.php) records; separate models store FAQs, announcements, and website settings.
- Pages have English/Urdu titles, a unique slug, draft/published status, and a publication timestamp. Sections support English/Urdu headings, body content and JSON data, an optional image, an active flag, and a sort order. FAQs and announcements also have language-specific fields, ordering, and active controls; announcements can have publication and expiry dates.
- Admin CRUD and publish/unpublish actions are implemented in [`CmsPageController.php`](backend/app/Http/Controllers/Admin/CmsPageController.php). FAQ, announcement, and settings operations are in [`CmsManagementController.php`](backend/app/Http/Controllers/Admin/CmsManagementController.php). Laravel request validation rejects invalid page fields, JSON section data, dates, and image uploads.
- Public read-only content is served by [`PublicCmsPageController.php`](backend/app/Http/Controllers/PublicCmsPageController.php). It exposes only published pages and active sections, ordered by `sort_order` and then ID. FAQs are active and ordered; announcements are active and within their optional publish/expiry window.
- CMS routes require the existing Sanctum authentication, active-account middleware, and `cms:pages` permission. This permission is registered in [`RbacBootstrapService.php`](backend/app/Services/RbacBootstrapService.php); frontend route guards are additional UX checks, not a replacement for API authorization.
- Section images are stored on Laravel's `public` disk under `cms/`; logos are stored under `cms/settings/`. Responses provide public storage URLs. The UI previews selected images, and replaced/deleted CMS images are removed from storage.
- Administrative page, section, FAQ, announcement, and settings changes are recorded using the existing [`ActivityLog`](backend/app/Models/ActivityLog.php) model.
- [`CmsPages.jsx`](frontend/src/pages/admin/CmsPages.jsx), [`CmsPageSections.jsx`](frontend/src/pages/admin/CmsPageSections.jsx), [`CmsEntries.jsx`](frontend/src/pages/admin/CmsEntries.jsx), and [`CmsSettings.jsx`](frontend/src/pages/admin/CmsSettings.jsx) provide the admin screens and use the existing Axios client and authentication.

### CMS schema and setup migrations

The additive CMS migrations in [`database/migrations/`](backend/database/migrations/) are:

1. `2026_12_10_083633_create_cms_pages_and_sections_tables.php` creates `cms_pages` and `cms_page_sections`.
2. `2026_12_10_090000_extend_cms_content_and_add_faqs_announcements_settings.php` adds section keys and bilingual JSON data, creates FAQs/announcements/settings tables, and ensures the published `home` page and default settings exist.
3. `2026_12_10_100000_seed_homepage_cms_content.php` adds English starter homepage sections and FAQs if they are missing.
4. `2026_12_10_110000_backfill_urdu_homepage_content.php` fills Urdu starter section, FAQ, announcement, and settings content only when the English fields still match the original seed values and the Urdu fields are empty. It does not overwrite customized text.

These are normal additive migrations: do not use `migrate:fresh` on an existing database.

The original `GET /api/public/pages/home` failure was caused by the absence of a published page with the `home` slug. The additive seed migration creates that record and starter sections. API requests to protected endpoints are also configured to return JSON rather than redirecting to a nonexistent web login route; this behavior is set in [`bootstrap/app.php`](backend/bootstrap/app.php).

### Solar scheme schema and seed data

The three additive migrations dated `2026_12_11` create `scheme_phases`, `electricity_consumers`, and `applications`. [`SchemePhaseSeeder.php`](backend/database/seeders/SchemePhaseSeeder.php) adds bilingual 2025 and 2026 sample phases, and [`ElectricityConsumerSeeder.php`](backend/database/seeders/ElectricityConsumerSeeder.php) adds fictional consumer records for demonstration and testing. `DatabaseSeeder` invokes these seeders; the consumer records are not a live electricity-company lookup.

### Role and permission enforcement

- API route definitions and middleware requirements are in [`routes/api.php`](backend/routes/api.php).
- `auth:sanctum` authenticates protected API requests; the `active` middleware blocks disabled accounts and revokes their current token.
- `permission` and `role` middleware aliases are registered in [`bootstrap/app.php`](backend/bootstrap/app.php).
- [`CheckPermission.php`](backend/app/Http/Middleware/CheckPermission.php) supports pipe-separated permission alternatives. [`CheckRole.php`](backend/app/Http/Middleware/CheckRole.php) supports pipe-separated role alternatives.
- Frontend route checks improve navigation/UX, but backend middleware is the actual API access control.

### Activity logging

[`ActivityLog.php`](backend/app/Models/ActivityLog.php) records actions, descriptions, user IDs, IP addresses, metadata, and timestamps. Authentication, profile changes, password resets, and admin CRUD operations create audit records. The helper reports logging errors without interrupting the main request.

### Database and locations

The main application schema is defined in [`database/migrations/`](backend/database/migrations/):

- `users`, sessions, password-reset tokens, and Sanctum personal access tokens.
- User status and login timestamp fields.
- Roles, permissions, `role_user`, and `role_permission` pivot tables.
- Activity logs.
- Additional user profile columns for phone, addresses, and location IDs.
- `scheme_phases`, `electricity_consumers`, and `applications` for the solar application workflow.
- CMS pages and ordered sections, bilingual FAQs and announcements, and singleton-style website settings.

The location models point to existing regional tables named `tbl_province`, `tbl_division`, `tbl_district`, and `tbl_tehsil`. [`LocationController.php`](backend/app/Http/Controllers/LocationController.php) returns active records in cascading order. The migrations listed in this project do not create those regional reference tables, so confirm they are present in the database you configure.

Location validation and clearing of non-Pakistan region IDs are centralized in [`LocationValidationRules.php`](backend/app/Support/LocationValidationRules.php).

## 5. API route map

All routes below are declared in [`routes/api.php`](backend/routes/api.php); Laravel prefixes them with `/api`.

| Method and path | Purpose | Access |
|---|---|---|
| `GET /health` | Backend health response | Public |
| `GET /public/pages`, `GET /public/pages/{slug}` | Published pages and their active sections, including bilingual fields and image URLs | Public |
| `GET /public/faqs`, `GET /public/announcements`, `GET /public/settings` | Public FAQs and announcements (active and in date range where applicable), plus website settings | Public |
| `GET /locations/provinces` | Active provinces | Public |
| `GET /locations/divisions?province_id=...` | Divisions for province | Public |
| `GET /locations/districts?division_id=...` | Districts for division | Public |
| `GET /locations/tehsils?district_id=...` | Tehsils for district | Public |
| `GET /captcha` | Generate CAPTCHA challenge | Public |
| `POST /register`, `POST /login` | Register/sign in | Public; CAPTCHA required unless disabled |
| `GET /email/verify/{id}/{hash}` | Verify email from a signed link | Public; signed URL and throttled |
| `POST /email/verification-notification` | Resend verification email | Public or authenticated; throttled |
| `POST /logout`, `GET /user` | End session / return current user | Authenticated and active |
| `POST /forgot-password`, `POST /reset-password` | Email reset link / apply reset token | Public |
| `GET /dashboard/overview` | Profile readiness and recent activity | Authenticated, active, `dashboard:view` |
| `PUT /profile`, `PUT /profile/password` | Update profile / change signed-in password | Authenticated, active, `profile:update` |
| `GET /scheme-phases/active` | List phases available for applications | Authenticated, active, `dashboard:view` |
| `POST /electricity-consumers/lookup` | Look up a bill reference and evaluate eligibility | Authenticated, active, `dashboard:view` |
| `GET|POST /applications`, `GET /applications/{application}` | Submit and track the signed-in user's applications | Authenticated, active, `dashboard:view`; owner-only reads |
| `GET|POST /admin/phases`, `PUT /admin/phases/{phase}`, `PATCH /admin/phases/{phase}/toggle-status` | Administer scheme phases; phase application listing is also available | Authenticated, active, `phases:manage` (or `applications:read` for read-only access) |
| `GET /admin/applications`, `GET /admin/applications/{application}`, `PATCH /admin/applications/{application}/status` | Search, inspect, and review applications | Authenticated, active, `applications:read` / `applications:review` |
| `GET /admin/users`, `POST /admin/users`, `GET|PUT|DELETE /admin/users/{user}`, `PATCH /admin/users/{user}/toggle-status` | User administration | Authenticated, active, user permissions |
| `GET|POST /admin/roles`, `PUT|DELETE /admin/roles/{role}`, `PUT /admin/roles/{role}/permissions` | Role administration | Authenticated, active, `roles:manage` |
| `/admin/permissions...` | Permission listing, matrix, assignment, CRUD | Authenticated, active, permission-related permissions |
| `/admin/cms/pages...` | Page and section CRUD, publish/unpublish, image upload | Authenticated, active, `cms:pages` |
| `/admin/cms/faqs...`, `/admin/cms/announcements...`, `/admin/cms/settings` | FAQ/announcement CRUD and website settings/logo updates | Authenticated, active, `cms:pages` |
| `GET /admin/metrics` | Admin statistics and activity | Authenticated, active, `admin:dashboard` |

## 6. Main libraries

### Frontend

| Library | Use |
|---|---|
| `react`, `react-dom` | UI components and rendering |
| `react-router-dom` | Client-side routing and route guards |
| `axios` | HTTP API client |
| `tailwindcss`, `@tailwindcss/vite` | Utility-first styling and Vite integration |
| `lucide-react` | UI icons |
| `vite`, `@vitejs/plugin-react` | Frontend dev server and production bundling |
| `eslint` and React ESLint plugins | Linting |

The declarations and scripts are in [`package.json`](frontend/package.json).

CMS UI uses the existing React, Axios, Tailwind, and icon packages. English/Urdu text is implemented with a small in-repository React context and translation data; no external internationalization package is used.

### Backend

| Package | Use |
|---|---|
| `laravel/framework` | HTTP routing, validation, Eloquent ORM, mail, password hashing, logging, and application lifecycle |
| `laravel/sanctum` | API personal access tokens and stateful API support |
| `mews/captcha` | CAPTCHA generation and verification |
| `phpunit/phpunit` | Backend automated tests |
| `laravel/pint` | PHP code formatting |

Dependencies and Composer scripts are in [`composer.json`](backend/composer.json).

CMS, verification, and application workflows use Laravel's existing Eloquent models, request validation, authorization middleware, activity logging, mail, and storage. No new npm or Composer dependencies were added for these features; `mews/captcha` is an existing dependency used by authentication.

## 7. Running the project locally

Use two terminals from the workspace root.

### Backend terminal

```powershell
Set-Location .\backend
composer install
Copy-Item .env.example .env
php artisan key:generate
php artisan migrate
php artisan db:seed
php artisan storage:link
php artisan serve
```

The API will normally be available at `http://localhost:8000`. Configure the database in the backend `.env` before migrating. Run `php artisan storage:link` to expose CMS uploads from Laravel's public disk. Set admin bootstrap values there if you are initializing a local database; never use development credentials in a deployed environment. On an existing database, run the additive migrations; do not run `migrate:fresh`.

### Frontend terminal

```powershell
Set-Location .\frontend
npm install
npm run dev
```

Vite normally serves the frontend at `http://localhost:5173`. If the API is elsewhere, set `VITE_API_BASE_URL` for the frontend.

### Email setup

For Gmail SMTP, configure the following in `backend/.env` (do not commit that file or copy its credentials into this guide):

```dotenv
MAIL_MAILER=smtp
MAIL_SCHEME=tls
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=your-address@gmail.com
MAIL_PASSWORD=your-google-app-password
MAIL_FROM_ADDRESS=your-address@gmail.com
FRONTEND_URL=http://localhost:5173
```

Use a Google App Password for `MAIL_PASSWORD`. After changing environment values on a server with cached config, run `php artisan config:clear`.

## 8. Tests and quality checks

```powershell
# Backend
Set-Location .\backend
php artisan test

# Frontend
Set-Location ..\frontend
npm run lint
npm run build
```

The backend feature suite in [`AuthRbacTest.php`](backend/tests/Feature/AuthRbacTest.php) covers CAPTCHA, phone validation, registration/login, signed email verification and resend, permissions, admin user CRUD/self-protection, and password-reset email/token behavior. [`SolarApplicationWorkflowTest.php`](backend/tests/Feature/SolarApplicationWorkflowTest.php) covers consumer lookup and eligibility boundaries, application submission and duplicate prevention, applicant ownership, and admin search/review/status updates. [`SchemePhaseTest.php`](backend/tests/Feature/SchemePhaseTest.php) covers phase management and authorization. [`CmsContentTest.php`](backend/tests/Feature/CmsContentTest.php) covers starter CMS content, active/sorted sections, bilingual Unicode output, page/section CRUD and image upload, FAQ/announcement/settings management, and CMS authorization. The frontend package currently defines lint/build scripts but no frontend test script.

## 9. Where to start when explaining the code

1. Start at [`App.jsx`](frontend/src/App.jsx) to explain user-visible routes and their guards.
2. Explain shared auth/API state using [`AuthContext.jsx`](frontend/src/context/AuthContext.jsx) and [`api.js`](frontend/src/servicess/api.js).
3. Walk through a user flow: [`Register.jsx`](frontend/src/pages/Register.jsx) → `POST /api/register` → [`AuthController.php`](backend/app/Http/Controllers/AuthController.php) → [`User.php`](backend/app/Models/User.php).
4. Explain verification via [`VerifyEmail.jsx`](frontend/src/pages/VerifyEmail.jsx), [`EmailVerificationMail.php`](backend/app/Mail/EmailVerificationMail.php), the verification template, and signed routes in [`api.php`](backend/routes/api.php).
5. Explain solar eligibility/submission using [`SolarApplication.jsx`](frontend/src/pages/SolarApplication.jsx), [`EligibilityService.php`](backend/app/Services/EligibilityService.php), and [`SolarApplicationController.php`](backend/app/Http/Controllers/SolarApplicationController.php).
6. Explain application review via [`ApplicationManagement.jsx`](frontend/src/pages/admin/ApplicationManagement.jsx), [`AdminApplicationController.php`](backend/app/Http/Controllers/Admin/AdminApplicationController.php), and the application permissions.
7. Explain profile editing via [`Profile.jsx`](frontend/src/pages/Profile.jsx), [`ProfileController.php`](backend/app/Http/Controllers/ProfileController.php), and shared location logic.
8. Explain admin access with [`DashboardLayout.jsx`](frontend/src/components/DashboardLayout.jsx), the user/role controllers, [`CheckPermission.php`](backend/app/Http/Middleware/CheckPermission.php), and [`RbacBootstrapService.php`](backend/app/Services/RbacBootstrapService.php).
9. Explain password recovery with [`ForgotPassword.jsx`](frontend/src/pages/ForgotPassword.jsx), [`ResetPassword.jsx`](frontend/src/pages/ResetPassword.jsx), `AuthController`, and the password-reset mail template.
10. Explain language switching with [`LanguageContext.jsx`](frontend/src/context/LanguageContext.jsx), [`authTranslations.js`](frontend/src/content/authTranslations.js), and [`solarCmsFallback.js`](frontend/src/content/solarCmsFallback.js).
11. Explain public CMS delivery with [`Home.jsx`](frontend/src/pages/Home.jsx), [`PublicCmsPageController.php`](backend/app/Http/Controllers/PublicCmsPageController.php), the CMS models, and [`routes/api.php`](backend/routes/api.php).
12. Explain CMS editing and authorization with the admin CMS pages, [`CmsPageController.php`](backend/app/Http/Controllers/Admin/CmsPageController.php), [`CmsManagementController.php`](backend/app/Http/Controllers/Admin/CmsManagementController.php), and the `cms:pages` permission.
