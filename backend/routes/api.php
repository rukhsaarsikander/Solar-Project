<?php

use App\Http\Controllers\Admin\AdminApplicationController;
use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\AdminLogController;
use App\Http\Controllers\Admin\AdminPermissionController;
use App\Http\Controllers\Admin\AdminRoleController;
use App\Http\Controllers\Admin\AdminUserController;
use App\Http\Controllers\Admin\SchemePhaseController;
use App\Http\Controllers\Admin\TwoFactorSettingsController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CaptchaController;
use App\Http\Controllers\ElectricityConsumerController;
use App\Http\Controllers\LocationController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\SolarApplicationController;
use App\Http\Controllers\TwoFactorController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Admin\CmsPageController;
use App\Http\Controllers\Admin\CmsManagementController;
use App\Http\Controllers\PublicCmsPageController;


Route::get('/health', function () {
    return response()->json([
        'success' => true,
        'message' => 'Laravel backend is connected successfully!',
    ]);
});

// Public Location Endpoints
Route::get('/locations/provinces', [LocationController::class, 'provinces']);
Route::get('/locations/divisions', [LocationController::class, 'divisions']);
Route::get('/locations/districts', [LocationController::class, 'districts']);
Route::get('/locations/tehsils', [LocationController::class, 'tehsils']);

// Public Auth & CAPTCHA Endpoints
Route::get('/captcha', [CaptchaController::class, 'show']);
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::get('/email/verify/{id}/{hash}', [AuthController::class, 'verifyEmail'])
    ->middleware(['signed', 'throttle:6,1'])
    ->name('verification.verify');
Route::post('/email/verification-notification', [AuthController::class, 'resendVerificationEmail'])
    ->middleware('throttle:6,1')
    ->name('verification.send');
Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
Route::post('/reset-password', [AuthController::class, 'resetPassword']);

// Public Pending-Login Two-Factor Authentication Challenge Endpoints (Rate-Limited)
Route::middleware('throttle:10,1')->prefix('2fa')->group(function () {
    Route::post('/verify', [TwoFactorController::class, 'verifyLoginChallenge']);
    Route::post('/challenge/setup', [TwoFactorController::class, 'beginChallengeSetup']);
    Route::post('/challenge/confirm-setup', [TwoFactorController::class, 'confirmChallengeSetup']);
});

// Public CMS Content
Route::get('/public/pages', [PublicCmsPageController::class, 'index']);
Route::get('/public/pages/{slug}', [PublicCmsPageController::class, 'show']);
Route::get('/public/faqs', [PublicCmsPageController::class, 'faqs']);
Route::get('/public/announcements', [PublicCmsPageController::class, 'announcements']);
Route::get('/public/settings', [PublicCmsPageController::class, 'settings']);

// Authenticated, Active & Email-Verified Account Endpoints
Route::middleware(['auth:sanctum', 'active', 'verified'])->group(function () {
    Route::get('/user', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Standard User Dashboard & Profile
    Route::get('/dashboard/overview', [ProfileController::class, 'overview'])
        ->middleware('permission:dashboard:view');
    Route::put('/profile', [ProfileController::class, 'updateProfile'])
        ->middleware('permission:profile:update');
    Route::put('/profile/password', [ProfileController::class, 'updatePassword'])
        ->middleware('permission:profile:update');

    // Authenticated User Two-Factor Authentication Management
    Route::prefix('2fa')->group(function () {
        Route::get('/status', [TwoFactorController::class, 'status']);
        Route::post('/setup', [TwoFactorController::class, 'setup'])
            ->middleware('throttle:10,1');
        Route::post('/confirm', [TwoFactorController::class, 'confirm'])
            ->middleware('throttle:10,1');
        Route::post('/disable', [TwoFactorController::class, 'disable'])
            ->middleware('throttle:10,1');
        Route::post('/recovery-codes/regenerate', [TwoFactorController::class, 'regenerateRecoveryCodes'])
            ->middleware('throttle:6,1');
    });

    // Solar Scheme Active Phases, Consumer Lookup & User Applications
    Route::get('/scheme-phases/active', [SchemePhaseController::class, 'active'])
        ->middleware('permission:dashboard:view');
    Route::post('/electricity-consumers/lookup', [ElectricityConsumerController::class, 'lookup'])
        ->middleware('permission:dashboard:view');
    Route::get('/applications', [SolarApplicationController::class, 'index'])
        ->middleware('permission:dashboard:view');
    Route::post('/applications', [SolarApplicationController::class, 'store'])
        ->middleware('permission:dashboard:view');
    Route::get('/applications/{application}', [SolarApplicationController::class, 'show'])
        ->middleware('permission:dashboard:view');

    // Admin Dashboard & Management Modules
    Route::prefix('admin')->group(function () {
        // CMS Pages Management
        Route::middleware('permission:cms:pages')->group(function () {
            Route::get('/cms/pages', [CmsPageController::class, 'index']);
            Route::post('/cms/pages', [CmsPageController::class, 'store']);
            Route::get('/cms/pages/{cmsPage}', [CmsPageController::class, 'show']);
            Route::put('/cms/pages/{cmsPage}', [CmsPageController::class, 'update']);
            Route::delete('/cms/pages/{cmsPage}', [CmsPageController::class, 'destroy']);

            Route::patch('/cms/pages/{cmsPage}/publish', [CmsPageController::class, 'publish']);
            Route::patch('/cms/pages/{cmsPage}/unpublish', [CmsPageController::class, 'unpublish']);
            Route::post('/cms/pages/{cmsPage}/sections', [CmsPageController::class, 'storeSection']);
            Route::put('/cms/pages/{cmsPage}/sections/{sectionId}', [CmsPageController::class, 'updateSection']);
            Route::delete('/cms/pages/{cmsPage}/sections/{sectionId}', [CmsPageController::class, 'destroySection']);

            Route::get('/cms/faqs', [CmsManagementController::class, 'faqs']);
            Route::post('/cms/faqs', [CmsManagementController::class, 'storeFaq']);
            Route::put('/cms/faqs/{faq}', [CmsManagementController::class, 'updateFaq']);
            Route::delete('/cms/faqs/{faq}', [CmsManagementController::class, 'destroyFaq']);

            Route::get('/cms/announcements', [CmsManagementController::class, 'announcements']);
            Route::post('/cms/announcements', [CmsManagementController::class, 'storeAnnouncement']);
            Route::put('/cms/announcements/{announcement}', [CmsManagementController::class, 'updateAnnouncement']);
            Route::delete('/cms/announcements/{announcement}', [CmsManagementController::class, 'destroyAnnouncement']);

            Route::get('/cms/settings', [CmsManagementController::class, 'settings']);
            Route::post('/cms/settings', [CmsManagementController::class, 'updateSettings']);
        });
        Route::get('/metrics', [AdminDashboardController::class, 'metrics'])
            ->middleware('permission:admin:dashboard');

        // System Logs (Admin Role Only)
        Route::middleware(['role:admin', 'permission:admin:dashboard'])->prefix('logs')->group(function () {
            Route::get('/email', [AdminLogController::class, 'emailLogs']);
            Route::get('/email/{emailLog}', [AdminLogController::class, 'showEmailLog']);
            Route::get('/auth', [AdminLogController::class, 'loginLogs']);
            Route::get('/audit', [AdminLogController::class, 'auditLogs']);
            Route::get('/audit/{auditLog}', [AdminLogController::class, 'showAuditLog']);
        });

        // Scheme Phase Management
        Route::get('/phases', [SchemePhaseController::class, 'index'])
            ->middleware('permission:phases:manage|applications:read');
        Route::post('/phases', [SchemePhaseController::class, 'store'])
            ->middleware('permission:phases:manage');
        Route::put('/phases/{phase}', [SchemePhaseController::class, 'update'])
            ->middleware('permission:phases:manage');
        Route::patch('/phases/{phase}/toggle-status', [SchemePhaseController::class, 'toggleStatus'])
            ->middleware('permission:phases:manage');
        Route::get('/phases/{phase}/applications', [SchemePhaseController::class, 'applications'])
            ->middleware('permission:phases:manage|applications:read');

        // Solar Applications Management
        Route::get('/applications', [AdminApplicationController::class, 'index'])
            ->middleware('permission:applications:read');
        Route::get('/applications/{application}', [AdminApplicationController::class, 'show'])
            ->middleware('permission:applications:read');
        Route::patch('/applications/{application}/status', [AdminApplicationController::class, 'updateStatus'])
            ->middleware('permission:applications:review');

        // User Management
        Route::get('/users', [AdminUserController::class, 'index'])
            ->middleware('permission:users:read');
        Route::post('/users', [AdminUserController::class, 'store'])
            ->middleware('permission:users:create');
        Route::get('/users/{user}', [AdminUserController::class, 'show'])
            ->middleware('permission:users:read');
        Route::put('/users/{user}', [AdminUserController::class, 'update'])
            ->middleware('permission:users:update');
        Route::patch('/users/{user}/toggle-status', [AdminUserController::class, 'toggleStatus'])
            ->middleware('permission:users:update');
        Route::delete('/users/{user}', [AdminUserController::class, 'destroy'])
            ->middleware('permission:users:delete');

        // Role Management
        Route::get('/roles/options', [AdminRoleController::class, 'options'])
            ->middleware('permission:users:read|users:create|users:update|roles:manage');
        Route::get('/roles', [AdminRoleController::class, 'index'])
            ->middleware('permission:roles:manage');
        Route::post('/roles', [AdminRoleController::class, 'store'])
            ->middleware('permission:roles:manage');
        Route::put('/roles/{role}', [AdminRoleController::class, 'update'])
            ->middleware('permission:roles:manage');
        Route::put('/roles/{role}/permissions', [AdminRoleController::class, 'syncPermissions'])
            ->middleware('permission:roles:manage');
        Route::delete('/roles/{role}', [AdminRoleController::class, 'destroy'])
            ->middleware('permission:roles:manage');

        // Permission Management
        Route::get('/permissions', [AdminPermissionController::class, 'index'])
            ->middleware('permission:permissions:manage|roles:manage');
        Route::get('/permissions/matrix', [AdminPermissionController::class, 'matrix'])
            ->middleware('permission:permissions:manage');
        Route::post('/permissions', [AdminPermissionController::class, 'store'])
            ->middleware('permission:permissions:manage');
        Route::put('/permissions/assign', [AdminPermissionController::class, 'assign'])
            ->middleware('permission:permissions:manage');
        Route::put('/permissions/{permission}', [AdminPermissionController::class, 'update'])
            ->middleware('permission:permissions:manage');
        Route::delete('/permissions/{permission}', [AdminPermissionController::class, 'destroy'])
            ->middleware('permission:permissions:manage');

        // Two-Factor Authentication Configuration
        Route::middleware('permission:two_factor:manage')->prefix('two-factor')->group(function () {
            Route::get('/settings', [TwoFactorSettingsController::class, 'index']);
            Route::put('/settings', [TwoFactorSettingsController::class, 'update']);
            Route::get('/users', [TwoFactorSettingsController::class, 'users']);
        });


    });
});