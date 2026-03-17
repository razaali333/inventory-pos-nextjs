<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class CustomerGroup extends Model
{
    use HasFactory;

    protected $fillable = [
        'cust_group_name',
        'cust_group_code',
        'cust_group_isdefault',
    ];

    protected $casts = [
        'cust_group_isdefault' => 'boolean',
    ];
}
