<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SalesRep extends Model
{
    protected $table = 'salesrep';
    
    protected $fillable = [
        'salesrep_name',
        'salesrep_title',
        'salesrep_phone',
        'salesrep_mobile',
        'salesrep_mobile2',
        'salesrep_email',
        'salesrep_status',
        'salesrep_image',
        'salesrep_address'
    ];
    
    protected $casts = [
        'salesrep_status' => 'boolean',
    ];
    
    // If your table doesn't have created_at/updated_at columns
    public $timestamps = false;
}