# Website CMS

The CMS uses the portal's Laravel API, database, Sanctum authentication, and `cms:pages` permission. Active administrator accounts with that permission can manage pages, sections, FAQs, announcements, and website settings in the React admin console.

## Setup

From `job-portal-backend`, apply additive migrations and expose public-disk uploads:

```powershell
php artisan migrate
php artisan storage:link
```

The CMS migration creates a published `home` page and seeds editable homepage sections/FAQs only when they are absent. Existing pages and CMS content are preserved.

## Public API

- `GET /api/public/pages` lists published pages and their active sections.
- `GET /api/public/pages/{slug}` returns one published page and its active sections in `sort_order`, then ID order.
- `GET /api/public/faqs` returns active FAQs in display order.
- `GET /api/public/announcements` returns active announcements within their publish/expiry window.
- `GET /api/public/settings` returns public website settings and logo URLs.

The homepage requests `/api/public/pages/home`, FAQs, announcements, and settings. If CMS content is not available, it continues to render the existing local fallback content.

## Admin API

All `/api/admin/cms/*` endpoints require an authenticated active account with `cms:pages`.

- `/api/admin/cms/pages`: page create, read, update, delete, publish, and unpublish.
- `/api/admin/cms/pages/{page}/sections`: section create, update, and delete.
- `/api/admin/cms/faqs`: FAQ CRUD.
- `/api/admin/cms/announcements`: announcement CRUD and scheduling.
- `/api/admin/cms/settings`: read and update website settings.

Section images and both website logos accept image uploads up to 5 MB and are stored on Laravel's `public` disk. For homepage sections, set `section_key` to `hero`, `about`, `consumers`, `portal`, or `faq`. Optional structured bilingual values are stored as JSON objects in `data_en` and `data_ur`; simple headings and descriptions use their corresponding language fields.

The admin screens are available at `/admin/cms/pages`, `/admin/cms/faqs`, `/admin/cms/announcements`, and `/admin/cms/settings`.
