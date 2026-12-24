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
use App\Http\Controllers\TrustedDeviceController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Admin\CmsPageController;
use App\Http\Controllers\Admin\CmsManagementController;
use App\Http\Controllers\PublicCmsPageController;
use App\Http\Controllers\WapdaDistributionController;
use App\Http\Controllers\Admin\LocationManagementController;
use App\Http\Controllers\Admin\WapdaManagementController;
use App\Http\Controllers\Admin\ElectricityConsumerManagementController;
use App\Http\Controllers\Admin\BallotManagementController;
use App\Http\Controllers\Admin\ReportsController;
use App\Http\Controllers\Admin\InstallationManagementController;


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
Route::get('/locations/punjab-districts-geojson', [LocationController::class, 'punjabDistrictsGeoJson']);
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
    Route::get('/trusted-devices', [TrustedDeviceController::class, 'index']);
    Route::delete('/trusted-devices', [TrustedDeviceController::class, 'destroyAll']);
    Route::delete('/trusted-devices/{trustedDevice}', [TrustedDeviceController::class, 'destroy']);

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
        ->middleware('permission:applications:create-own|applications:submit-own|applications:create');
    Route::post('/electricity-consumers/lookup', [ElectricityConsumerController::class, 'lookup'])
        ->middleware('permission:applications:create-own|applications:submit-own|applications:create');
    Route::get('/wapda/divisions',[WapdaDistributionController::class,'divisions'])->middleware('permission:applications:create-own|applications:submit-own|applications:create|consumers:manage');
    Route::get('/wapda/sub-divisions',[WapdaDistributionController::class,'subDivisions'])->middleware('permission:applications:create-own|applications:submit-own|applications:create|consumers:manage');
    Route::get('/wapda/feeders',[WapdaDistributionController::class,'feeders'])->middleware('permission:applications:create-own|applications:submit-own|applications:create|consumers:manage');
    Route::post('/electricity-consumers/verify-feeder',[ElectricityConsumerController::class,'verifyFeeder'])->middleware('permission:applications:create-own|applications:submit-own|applications:create');
    Route::get('/applications', [SolarApplicationController::class, 'index'])
        ->middleware('permission:applications:read-own|application-status:read-own');
    Route::post('/applications', [SolarApplicationController::class, 'store'])
        ->middleware('permission:applications:create-own|applications:submit-own');
    Route::get('/applications/{application}', [SolarApplicationController::class, 'show'])
        ->middleware('permission:applications:read-own|application-status:read-own');
    Route::get('/installations/mine', [InstallationManagementController::class, 'own'])
        ->middleware('permission:installation:read-own');

    // Admin Dashboard & Management Modules
    Route::prefix('admin')->group(function () {
        Route::get('/installations/dashboard', [InstallationManagementController::class, 'dashboard'])->middleware('permission:installation:read|installation:manage');
        Route::get('/installations/districts', [InstallationManagementController::class, 'districts'])->middleware('permission:installation:read|installation:manage');
        Route::get('/inventory/dashboard', [InstallationManagementController::class, 'inventoryDashboard'])->middleware('permission:installation:read|installation:manage');
        Route::get('/inventory/available', [InstallationManagementController::class, 'availableSystems'])->middleware('permission:installation:read|installation:manage');
        Route::get('/installations/applicants', [InstallationManagementController::class, 'applicants'])->middleware('permission:installation:read|installation:manage');
        Route::post('/installations/applications/{application}/assign', [InstallationManagementController::class, 'assignSystem'])->middleware('permission:installation:manage');
        Route::patch('/installations/{installation}/status', [InstallationManagementController::class, 'updateStatus'])->middleware('permission:installation:manage');
        Route::patch('/installations/{installation}/reassign-system', [InstallationManagementController::class, 'reassignSystem'])->middleware('permission:installation:manage');
        Route::put('/districts/{district}/seat-allocation', [InstallationManagementController::class, 'updateAllocation'])->middleware('permission:installation:allocate');
        Route::post('/districts/{district}/manager', [InstallationManagementController::class, 'assignManager'])->middleware('permission:district-managers:manage');
        Route::get('/districts/{district}/manager-history', [InstallationManagementController::class, 'managerHistory'])->middleware('permission:district-managers:manage');
        Route::middleware(['role:super-admin', 'permission:security:manage'])->group(function () {
            Route::get('/security-settings', [\App\Http\Controllers\Admin\SecuritySettingsController::class, 'show']);
            Route::put('/security-settings', [\App\Http\Controllers\Admin\SecuritySettingsController::class, 'update']);
        });
        Route::get('/ballots',[BallotManagementController::class,'index'])->middleware('permission:ballot:read|ballot:manage');
        Route::post('/ballots/preview',[BallotManagementController::class,'preview'])->middleware('permission:ballot:preview|ballot:import|ballot:manage');
        Route::post('/ballots/imports/{ballotImport}/confirm',[BallotManagementController::class,'confirm'])->middleware('permission:ballot:confirm|ballot:manage');
        Route::get('/ballots/history',[BallotManagementController::class,'history'])->middleware('permission:ballot:read|ballot:manage');
        Route::get('/locations/{type}',[LocationManagementController::class,'index'])->middleware('permission:locations:read|locations:manage');
        Route::post('/locations/{type}',[LocationManagementController::class,'store'])->middleware('permission:locations:manage');
        Route::put('/locations/{type}/{id}',[LocationManagementController::class,'update'])->middleware('permission:locations:manage');
        Route::delete('/locations/{type}/{id}',[LocationManagementController::class,'destroy'])->middleware('permission:locations:manage');
        Route::get('/wapda/{type}',[WapdaManagementController::class,'index'])->middleware('permission:wapda:read|wapda:manage');
        Route::post('/wapda/{type}',[WapdaManagementController::class,'store'])->middleware('permission:wapda:manage');
        Route::put('/wapda/{type}/{id}',[WapdaManagementController::class,'update'])->middleware('permission:wapda:manage');
        Route::delete('/wapda/{type}/{id}',[WapdaManagementController::class,'destroy'])->middleware('permission:wapda:manage');
        Route::get('/electricity-consumers',[ElectricityConsumerManagementController::class,'index'])->middleware('permission:consumers:read|consumers:manage');
        Route::put('/electricity-consumers/{consumer}/feeder',[ElectricityConsumerManagementController::class,'assignFeeder'])->middleware('permission:consumers:manage');
        Route::get('/feeder-verifications',[ElectricityConsumerManagementController::class,'verifications'])->middleware('permission:feeder-verification:read|feeder-verification:review');
        Route::patch('/applications/{application}/feeder-verification',[ElectricityConsumerManagementController::class,'manualVerify'])->middleware('permission:feeder-verification:review');
        // CMS Pages Management
        Route::get('/cms/pages', [CmsPageController::class, 'index'])->middleware('permission:cms:read|cms:pages');
        Route::get('/cms/pages/{cmsPage}', [CmsPageController::class, 'show'])->middleware('permission:cms:read|cms:pages');
        Route::post('/cms/pages', [CmsPageController::class, 'store'])->middleware('permission:cms:create|cms:pages');
        Route::put('/cms/pages/{cmsPage}', [CmsPageController::class, 'update'])->middleware('permission:cms:update|cms:pages');
        Route::delete('/cms/pages/{cmsPage}', [CmsPageController::class, 'destroy'])->middleware('permission:cms:delete|cms:pages');
        Route::patch('/cms/pages/{cmsPage}/publish', [CmsPageController::class, 'publish'])->middleware('permission:cms:update|cms:pages');
        Route::patch('/cms/pages/{cmsPage}/unpublish', [CmsPageController::class, 'unpublish'])->middleware('permission:cms:update|cms:pages');
        Route::post('/cms/pages/{cmsPage}/sections', [CmsPageController::class, 'storeSection'])->middleware('permission:cms:create|cms:pages');
        Route::put('/cms/pages/{cmsPage}/sections/{sectionId}', [CmsPageController::class, 'updateSection'])->middleware('permission:cms:update|cms:pages');
        Route::delete('/cms/pages/{cmsPage}/sections/{sectionId}', [CmsPageController::class, 'destroySection'])->middleware('permission:cms:delete|cms:pages');
        Route::get('/cms/faqs', [CmsManagementController::class, 'faqs'])->middleware('permission:cms:read|cms:pages');
        Route::post('/cms/faqs', [CmsManagementController::class, 'storeFaq'])->middleware('permission:cms:create|cms:pages');
        Route::put('/cms/faqs/{faq}', [CmsManagementController::class, 'updateFaq'])->middleware('permission:cms:update|cms:pages');
        Route::delete('/cms/faqs/{faq}', [CmsManagementController::class, 'destroyFaq'])->middleware('permission:cms:delete|cms:pages');
        Route::get('/cms/announcements', [CmsManagementController::class, 'announcements'])->middleware('permission:cms:read|cms:pages');
        Route::post('/cms/announcements', [CmsManagementController::class, 'storeAnnouncement'])->middleware('permission:cms:create|cms:pages');
        Route::put('/cms/announcements/{announcement}', [CmsManagementController::class, 'updateAnnouncement'])->middleware('permission:cms:update|cms:pages');
        Route::delete('/cms/announcements/{announcement}', [CmsManagementController::class, 'destroyAnnouncement'])->middleware('permission:cms:delete|cms:pages');
        Route::get('/cms/settings', [CmsManagementController::class, 'settings'])->middleware('permission:cms:read|cms:settings-manage|cms:pages');
        Route::post('/cms/settings', [CmsManagementController::class, 'updateSettings'])->middleware('permission:cms:settings-manage|cms:pages');
        Route::get('/metrics', [AdminDashboardController::class, 'metrics'])
            ->middleware('permission:admin:dashboard');
        Route::get('/district-users', [AdminDashboardController::class, 'districtUsers'])
            ->middleware('permission:admin:dashboard');
        Route::get('/reports/summary', [ReportsController::class, 'summary'])->middleware('permission:reports:read');
        Route::get('/reports/options', [ReportsController::class, 'options'])->middleware('permission:reports:read');
        Route::get('/reports/{type}', [ReportsController::class, 'index'])->middleware('permission:reports:read');
        Route::get('/reports/{type}/export', [ReportsController::class, 'export'])->middleware('permission:reports:export');

        // System Logs (Admin Role Only)
        Route::prefix('logs')->group(function () {
            Route::get('/email', [AdminLogController::class, 'emailLogs'])->middleware('permission:email-logs.view|audit-logs:read');
            Route::get('/email/{emailLog}', [AdminLogController::class, 'showEmailLog'])->middleware('permission:email-logs.view|audit-logs:read');
            Route::post('/email/users/{user}/resend', [AdminLogController::class, 'resendVerification'])->middleware('permission:email-logs.manage');
            Route::post('/email/users/{user}/verify', [AdminLogController::class, 'manuallyVerify'])->middleware('permission:email-logs.manage');
            Route::get('/auth', [AdminLogController::class, 'loginLogs'])->middleware('permission:logs.view|audit-logs:read');
            Route::get('/audit', [AdminLogController::class, 'auditLogs'])->middleware('permission:logs.view|audit-logs:read');
            Route::get('/audit/{auditLog}', [AdminLogController::class, 'showAuditLog'])->middleware('permission:logs.view|audit-logs:read');
            Route::get('/system', [AdminLogController::class, 'systemLogs'])->middleware('permission:system-logs.view');
            Route::get('/system/{systemLog}', [AdminLogController::class, 'showSystemLog'])->middleware('permission:system-logs.view');
            Route::get('/export/{type}', [AdminLogController::class, 'export'])->middleware('permission:logs.export|system-logs.export|email-logs.manage');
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
            ->middleware('permission:applications:review|applications:manage');

        // User Management
        Route::get('/users', [AdminUserController::class, 'index'])
            ->middleware('permission:users:read');
        Route::post('/users', [AdminUserController::class, 'store'])
            ->middleware('permission:users:create');
        Route::post('/users/generate-password', [AdminUserController::class, 'generatePassword'])
            ->middleware(['permission:users:create|users:update', 'throttle:10,1']);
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
        Route::get('/roles/trash', [AdminRoleController::class, 'trashed'])
            ->middleware('permission:roles:manage');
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
        Route::post('/roles/{id}/restore', [AdminRoleController::class, 'restore'])
            ->middleware('permission:roles:manage');
        Route::delete('/roles/{id}/force', [AdminRoleController::class, 'forceDestroy'])
            ->middleware('permission:roles:manage');

        // Permission Management
        Route::get('/permissions/trash', [AdminPermissionController::class, 'trashed'])
            ->middleware('permission:permissions:manage');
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
        Route::post('/permissions/{id}/restore', [AdminPermissionController::class, 'restore'])
            ->middleware('permission:permissions:manage');
        Route::delete('/permissions/{id}/force', [AdminPermissionController::class, 'forceDestroy'])
            ->middleware('permission:permissions:manage');

        // Two-Factor Authentication Configuration
        Route::middleware('permission:two_factor:manage')->prefix('two-factor')->group(function () {
            Route::get('/settings', [TwoFactorSettingsController::class, 'index']);
            Route::put('/settings', [TwoFactorSettingsController::class, 'update']);
            Route::get('/users', [TwoFactorSettingsController::class, 'users']);
        });


    });
});
