<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UnitMapping extends Model
{
    protected $table = 'unit_mapping';

    protected $fillable = [
        'item_id',
        'uom_id',
        'unit_id',
        'conv_from',
        'conv_to',
        'qty_on_hand',
        'sale_price',
        'avg_cost',
    ];

    // Relationship with Items
    public function item()
    {
        return $this->belongsTo(Products::class, 'item_id');
    }

    // Relationship with Unit
    public function unit()
    {
        return $this->belongsTo(Units::class, 'unit_id');
    }

     // Relationship to the actual Unit for the uom_id (e.g., "pack" unit)
    public function uomUnit()
    {
        return $this->belongsTo(Units::class, 'uom_id');
    }

    // Relationship to the actual Unit for the unit_id (e.g., "ea" unit if it's the 'base' for conversion)
    public function baseUnit()
    {
        return $this->belongsTo(Units::class, 'unit_id');
    }

    // Relationship back to the Product (if you need to access product from mapping)
    public function product()
    {
        return $this->belongsTo(Products::class, 'item_id');
    }
}