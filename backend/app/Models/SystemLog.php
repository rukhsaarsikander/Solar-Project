<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class SystemLog extends Model
{
    public $timestamps = false;
    protected $fillable = ['fingerprint','severity','module','message','request_method','endpoint','error_code','correlation_id','exception_class','exception_message','stack_trace','context','user_id','ip_address','user_agent','created_at'];
    protected function casts(): array { return ['context'=>'array','created_at'=>'datetime']; }
}
