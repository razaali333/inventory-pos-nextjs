<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProductType extends Model
{
    protected $table = 'type';

    protected $fillable = [
        'name',
        'description',
        'status',	
    ];

    public function products()
    {
        return $this->hasMany(Products::class, 'type_id', 'id');
    }
}
