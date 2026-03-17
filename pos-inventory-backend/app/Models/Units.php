<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Units extends Model
{
    protected $table = 'units';

    protected $fillable = [
        'name',
    ];

    public function unit_mapping()
    {
        return $this->hasMany(UnitMapping::class, 'unit_id', 'id');
    }
}
