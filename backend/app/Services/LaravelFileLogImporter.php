<?php
namespace App\Services;

use App\Models\SystemLog;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

class LaravelFileLogImporter
{
    private const LEVELS = ['warning','error','critical','alert','emergency'];

    public function import(?string $path = null): int
    {
        $path ??= storage_path('logs/laravel.log');
        if (! is_file($path) || ! is_readable($path)) return 0;
        $signature=(string)(filemtime($path)?:0).':'.(string)(filesize($path)?:0);
        $cacheKey='system-log-import:'.sha1($path);
        if(Cache::get($cacheKey)===$signature)return 0;
        $handle = fopen($path, 'rb'); if (! $handle) return 0;
        $size = filesize($path) ?: 0; if ($size > 10 * 1024 * 1024) fseek($handle, $size - (10 * 1024 * 1024));
        $entries=[]; $current=null;
        while (($line=fgets($handle))!==false) {
            if (preg_match('/^\[([^]]+)]\s+([^.\s]+)\.([A-Z]+):\s+(.*)$/', rtrim($line,"\r\n"), $m)) {
                if ($current) $entries[]=$current;
                $current=['timestamp'=>$m[1],'module'=>$m[2],'severity'=>strtolower($m[3]),'body'=>$m[4], 'details'=>''];
            } elseif ($current) $current['details'].=$line;
        }
        fclose($handle); if ($current) $entries[]=$current;
        $created=0;
        foreach ($entries as $entry) {
            if (! in_array($entry['severity'],self::LEVELS,true)) continue;
            $raw=$entry['body']."\n".$entry['details']; $fingerprint=hash('sha256',$entry['timestamp'].'|'.$entry['module'].'|'.$raw);
            $context=[]; $message=$entry['body'];
            if (preg_match('/^(.*?)\s+(\{.*\})$/s',$message,$parts)) { $message=trim($parts[1]); $decoded=json_decode($parts[2],true); if(is_array($decoded))$context=LogRedactionService::values($decoded); }
            $exceptionClass=null; if(preg_match('/\[object]\s+\(([^(:]+)(?:\(code:\s*([^)]*)\))?:\s*(.*?)\s+at\s+/s',$raw,$x)){$exceptionClass=$x[1];$context['exception_code']=$x[2]??null;}
            $row=SystemLog::query()->firstOrCreate(['fingerprint'=>$fingerprint],[
                'severity'=>$entry['severity'],'module'=>$entry['module'],'message'=>LogRedactionService::text($message,10000),
                'error_code'=>$context['error_code']??($context['exception_code']??null),'exception_class'=>$exceptionClass,
                'exception_message'=>$exceptionClass?LogRedactionService::text($message,10000):null,
                'stack_trace'=>trim($entry['details'])!==''?LogRedactionService::text($entry['details'],50000):null,
                'context'=>$context?:null,'created_at'=>Carbon::parse($entry['timestamp']),
            ]);
            if ($row->wasRecentlyCreated) $created++;
        }
        Cache::put($cacheKey,$signature,now()->addDay());
        return $created;
    }
}
