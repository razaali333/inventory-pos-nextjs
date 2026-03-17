<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PricelevelperItem extends Model
{
    //
    protected $table = 'price_level_per_item';
    protected $fillable = ['l_id', 'item_id', 'item_per_level'];
}
