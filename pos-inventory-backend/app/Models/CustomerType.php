<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CustomerType extends Model
{
    protected $fillable = ['cust_type_code', 'cust_type_name', 'cust_type_isdefault'];
    protected $casts = ['cust_type_isdefault' => 'boolean'];
}
