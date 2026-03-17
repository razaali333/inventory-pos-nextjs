<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Facades\DB;
class Warehouse extends Model
{
    protected $table = 'warehouses';
    protected $primaryKey = 'warehouse_id';
    public $incrementing = true;
    protected $keyType = 'int';
    
    protected $fillable = [
        'warehouse_name',
        'warehouse_address',
        'warehouse_status',
        'warehouse_code',
        'warehouse_phone',
        'warehouse_email',
        'warehouse_manager',
    ];

    protected $casts = [
        'warehouse_status' => 'boolean',
    ];

    /**
     * Get the purchase order details for the warehouse.
     *
     * @return HasMany
     */
    public function purchaseOrderDetails(): HasMany
    {
        return $this->hasMany(PurchaseOrderDetail::class, 'warehouse_id', 'warehouse_id');
    }

    /**
     * Get the purchase order receives for the warehouse.
     *
     * @return HasMany
     */
    public function purchaseOrderReceives(): HasMany
    {
        return $this->hasMany(PurchaseOrderReceive::class, 'rec_warehouse', 'warehouse_id');
    }

    /**
     * Get the item warehouse records for the warehouse.
     *
     * @return HasMany
     */
    public function itemWarehouses(): HasMany
    {
        return $this->hasMany(ItemWarehouse::class, 'warehouse_id', 'warehouse_id');
    }

    /**
     * Get the items that belong to the warehouse.
     *
     * @return BelongsToMany
     */
    public function items(): BelongsToMany
    {
        return $this->belongsToMany(Products::class, 'item_warehouse', 'warehouse_id', 'item_id')
            ->withPivot(['qty', 'conv_from', 'unit_id', 'invoice_type', 'invoice_status', 'inv_date'])
            ->withTimestamps();
    }

    /**
     * Get the formatted warehouse name.
     *
     * @return string
     */
    public function getFormattedNameAttribute(): string
    {
        return $this->warehouse_code 
            ? "{$this->warehouse_code} - {$this->warehouse_name}"
            : $this->warehouse_name;
    }

    /**
     * Get the status text.
     *
     * @return string
     */
    public function getStatusTextAttribute(): string
    {
        return $this->warehouse_status ? 'Active' : 'Inactive';
    }

    /**
     * Get the total quantity of all items in the warehouse.
     *
     * @return float
     */
    public function getTotalQuantityAttribute(): float
    {
        return $this->itemWarehouses()
            ->where('invoice_type', 4) // Purchase Order
            ->sum(DB::raw('qty * conv_from'));
    }

    /**
     * Scope a query to only include active warehouses.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeActive($query)
    {
        return $query->where('warehouse_status', true);
    }

    /**
     * Scope a query to only include inactive warehouses.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeInactive($query)
    {
        return $query->where('warehouse_status', false);
    }

    /**
     * Scope a query to search warehouses by name or code.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @param  string  $search
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeSearch($query, $search)
    {
        return $query->where(function ($q) use ($search) {
            $q->where('warehouse_name', 'like', "%{$search}%")
              ->orWhere('warehouse_code', 'like', "%{$search}%");
        });
    }
}