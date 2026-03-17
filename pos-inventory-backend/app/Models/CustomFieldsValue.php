<?php

namespace App\Models;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CustomFieldsValue extends Model
{
   use HasFactory;
    protected $table = 'custom_fields_value';
    protected $fillable = ['cust_field_id', 'item_id', 'cust_field_value'];

     public function products()
    {
        return $this->hasMany(Products::class, 'item_id', 'id');
    }

}
