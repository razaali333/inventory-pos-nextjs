<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PurchaseOrderDetail extends Model
{
    protected $table = 'po_invoice_detail';
    protected $primaryKey = 'detail_id';
    public $incrementing = true;
    protected $keyType = 'int';
    
    protected $fillable = [
        'inv_id',
        'inv_item_id',
        'item_quantity',
        'conv_from',
        'inv_item_quantity',
        'bonus_qty',
        'unit_id',
        'unit_name',
        'warehouse_id',
        'inv_item_price',
        'inv_item_sprice',
        'inv_item_discount',
        'inv_item_subTotal',
    ];

    protected $casts = [
        'item_quantity' => 'float',
        'conv_from' => 'float',
        'inv_item_quantity' => 'float',
        'bonus_qty' => 'float',
        'unit_id' => 'integer',
        'warehouse_id' => 'integer',
        'inv_item_price' => 'float',
        'inv_item_sprice' => 'float',
        'inv_item_discount' => 'float',
        'inv_item_subTotal' => 'float',
    ];

    /**
     * Get the purchase order that owns the detail.
     *
     * @return BelongsTo
     */
    public function purchaseOrder(): BelongsTo
    {
        return $this->belongsTo(PurchaseOrder::class, 'inv_id', 'invoice_id');
    }

    /**
     * Get the item that owns the detail.
     *
     * @return BelongsTo
     */
    public function item(): BelongsTo
    {
        return $this->belongsTo(Products::class, 'inv_item_id', 'id');
    }

    /**
     * Get the unit that owns the detail.
     *
     * @return BelongsTo
     */
    public function unit(): BelongsTo
    {
        return $this->belongsTo(Units::class, 'unit_id', 'unit_id');
    }

    /**
     * Get the warehouse that owns the detail.
     *
     * @return BelongsTo
     */
    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id', 'warehouse_id');
    }
}