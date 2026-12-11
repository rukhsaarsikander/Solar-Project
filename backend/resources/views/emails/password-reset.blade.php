<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Password Reset</title>
</head>
<body style="font-family: Inter, Arial, sans-serif; color: #1e293b; background-color: #f8fafc; padding: 24px;">
    <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px;">
        <h2 style="margin: 0 0 16px; color: #0f766e;">Job Portal Password Reset</h2>
        <p style="margin: 0 0 16px; line-height: 1.6;">Hello {{ $userName }},</p>
        <p style="margin: 0 0 24px; line-height: 1.6;">
            We received a request to reset the password for your Job Portal account. Click the button below to choose a new password. This link expires in {{ $expiresInMinutes }} minutes.
        </p>
        <p style="margin: 0 0 24px;">
            <a href="{{ $resetUrl }}" style="display: inline-block; background: #0f766e; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 24px; border-radius: 10px;">
                Reset Password
            </a>
        </p>
        <p style="margin: 0 0 8px; font-size: 13px; color: #64748b;">
            If the button does not work, copy and paste this URL into your browser:
        </p>
        <p style="margin: 0 0 24px; font-size: 12px; color: #0f766e; word-break: break-all;">
            {{ $resetUrl }}
        </p>
        <p style="margin: 0; font-size: 12px; color: #94a3b8;">
            If you did not request a password reset, you can safely ignore this email.
        </p>
    </div>
</body>
</html>
