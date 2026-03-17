<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UomBarcode extends Model
{
    protected $table = 'uom_barcodes'; // Adjust if needed

    protected $primaryKey = 'id';

    public $incrementing = true;

    public $timestamps = false; // Set to true if you have created_at/updated_at

    protected $fillable = [
        'id',
        'item_id',
        'uom_id',
        'barcode',
        'upc'
    ];

    protected $casts = [
        'upc' => 'integer',
        'barcode' => 'string',
    ];

    /**
     * Define the relationship: UomBarcode belongs to an Item
     */
    public function item()
    {
        return $this->belongsTo(Products::class, 'item_id', 'id');
    }

    /**
     * Define the relationship: UomBarcode belongs to a Unit of Measure (optional)
     */
    public function uom()
    {
        return $this->belongsTo(UnitMapping::class, 'uom_id', 'id');
    }
}