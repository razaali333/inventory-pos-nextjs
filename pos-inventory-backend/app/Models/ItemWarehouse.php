<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ItemWarehouse extends Model
{
    protected $table = 'item_warehouse'; // Adjust if your table name differs

    protected $primaryKey = 'inv_id';

    public $incrementing = true;

    public $timestamps = false; // Set to true if you use created_at/updated_at

    protected $fillable = [
        'inv_id',
        'item_id',
        'qty',
        'conv_from',
        'warehouse_id',
        'unit_id',
        'invoice_type',
        'invoice_status',
        'inv_date',
    ];

    protected $casts = [
        'qty' => 'double',
        'inv_date' => 'date',
        'invoice_status' => 'string',
        'conv_from' => 'string',
    ];

    /**
     * Define the relationship: ItemWarehouse belongs to an Item
     */
    public function item()
    {
        return $this->belongsTo(Products::class, 'item_id', 'id');
    }
}