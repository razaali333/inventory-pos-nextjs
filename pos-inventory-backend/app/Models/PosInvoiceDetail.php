<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class PosInvoiceDetail extends Model
{
    use HasFactory;

    /**
     * The table associated with the model.
     *
     * @var string
     */
    protected $table = 'pos_invoice_detail';

    /**
     * The primary key associated with the table.
     *
     * @var string
     */
    protected $primaryKey = 'pos_idx';

    /**
     * Indicates if the model's ID is auto-incrementing.
     *
     * @var bool
     */
    public $incrementing = true;

    /**
     * The attributes that are mass assignable.
     *
     * @var array
     */
    protected $fillable = [
        'inv_id',
        'inv_item_id',
        'inv_item_name',
        'item_quantity',
        'conv_from',
        'inv_item_quantity',
        'unit_id',
        'warehouse_id',
        'unit_name',
        'inv_item_price',
        'item_purchase_price',
        'inv_item_discount',
        'inv_item_subTotal',
    ];

    /**
     * The attributes that should be cast.
     *
     * @var array
     */
    protected $casts = [
        'item_quantity' => 'decimal:2',
        'conv_from' => 'decimal:2',
        'inv_item_quantity' => 'decimal:2',
        'inv_item_price' => 'decimal:2',
        'item_purchase_price' => 'decimal:2',
        'inv_item_discount' => 'decimal:2',
        'inv_item_subTotal' => 'decimal:2',
    ];

    /**
     * Indicates if the model should be timestamped.
     *
     * @var bool
     */
    public $timestamps = false;

    /**
     * Get the invoice that owns the invoice detail.
     */
    public function invoice()
    {
        return $this->belongsTo(PosInvoice::class, 'inv_id', 'invoice_id');
    }

    /**
     * Get the item/product associated with the invoice detail.
     */
    public function item()
    {
        return $this->belongsTo(Products::class, 'inv_item_id', 'id');
    }

    /**
     * Get the unit associated with the invoice detail.
     */
    public function unit()
    {
        return $this->belongsTo(Units::class, 'unit_id', 'id');
    }

    /**
     * Get the warehouse associated with the invoice detail.
     */
    public function warehouse()
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id', 'id');
    }
}