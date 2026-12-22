<?php
namespace App\Services;

class LogRedactionService
{
    private const SECRET_KEYS = ['password','password_confirmation','current_password','token','access_token','refresh_token','authorization','cookie','secret','otp','verification_url','signed_url','api_key','credential'];
    public static function values(array $values): array
    {
        $clean=[];
        foreach($values as $key=>$value){
            if(self::secretKey((string)$key)){ $clean[$key]='[REDACTED]'; continue; }
            $clean[$key]=is_array($value)?self::values($value):(is_scalar($value)||$value===null?self::text((string)$value):get_debug_type($value));
        }
        return $clean;
    }
    public static function text(?string $text, int $limit=10000): ?string
    {
        if($text===null)return null;
        $text=preg_replace('/(Bearer\s+)[A-Za-z0-9._~+\/-]+=*/i','$1[REDACTED]',$text);
        $text=preg_replace('/([?&](?:token|signature|hash|key)=)[^&\s]+/i','$1[REDACTED]',$text);
        $text=preg_replace('/\b(password|token|secret|credential|api[_-]?key|authorization)\s*[=:]\s*[^\s,&}]+/i','$1=[REDACTED]',$text);
        return mb_substr($text,0,$limit);
    }
    private static function secretKey(string $key): bool { $key=strtolower($key); foreach(self::SECRET_KEYS as $secret)if(str_contains($key,$secret))return true; return false; }
}
