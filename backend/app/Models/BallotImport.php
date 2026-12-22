<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BallotImport extends Model
{
    protected $fillable = ['uploaded_by','original_filename','stored_path','file_hash','status','total_rows','valid_rows','invalid_rows','preview_rows','error_report','imported_at'];
    protected function casts(): array { return ['preview_rows'=>'array','error_report'=>'array','imported_at'=>'datetime']; }
    public function uploader(): BelongsTo { return $this->belongsTo(User::class, 'uploaded_by'); }
}
