<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PurchaseOrder extends Model
{
    protected $table = 'po_invoice';
    protected $primaryKey = 'invoice_id';
    public $incrementing = true;
    protected $keyType = 'int';
    
    protected $fillable = [
        'invoice_no',
        'invoice_type',
        'vendor_id',
        'invoice_date',
        'invoice_status',
        'discount_invoice',
        'invoice_total',
        'invoice_paid',
        'paid_date',
        'custom',
    ];

    protected $casts = [
        'invoice_type' => 'integer',
        'vendor_id' => 'integer',
        'invoice_status' => 'integer',
        'discount_invoice' => 'float',
        'invoice_total' => 'float',
        'invoice_paid' => 'float',
        'invoice_date' => 'datetime',
        'paid_date' => 'datetime',
    ];

    /**
     * Get the vendor that owns the purchase order.
     *
     * @return BelongsTo
     */
    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class, 'vendor_id', 'vendor_id');
    }

    /**
     * Get the details for the purchase order.
     *
     * @return HasMany
     */
    public function details(): HasMany
    {
        return $this->hasMany(PurchaseOrderDetail::class, 'inv_id', 'invoice_id');
    }

    /**
     * Get the receive records for the purchase order.
     *
     * @return HasMany
     */
    public function receives(): HasMany
    {
        return $this->hasMany(PurchaseOrderReceive::class, 'po_id', 'invoice_id');
    }

    /**
     * Get the formatted invoice number with prefix.
     *
     * @return string
     */
    public function getFormattedInvoiceNoAttribute(): string
    {
        $prefix = $this->invoice_type == 1 ? 'PO' : 'PR';
        return $prefix . '-' . str_pad($this->invoice_no, 5, '0', STR_PAD_LEFT);
    }

    /**
     * Get the status text.
     *
     * @return string
     */
    public function getStatusTextAttribute(): string
    {
        switch ($this->invoice_status) {
            case 1:
                return 'Draft';
            case 2:
                return 'Open';
            case 3:
                return 'Partially Received';
            case 4:
                return 'Received';
            case 5:
                return 'Closed';
            case 6:
                return 'Cancelled';
            default:
                return 'Unknown';
        }
    }

    /**
     * Get the type text.
     *
     * @return string
     */
    public function getTypeTextAttribute(): string
    {
        return $this->invoice_type == 1 ? 'Purchase Order' : 'Purchase Return';
    }

    /**
     * Get the balance due.
     *
     * @return float
     */
    public function getBalanceDueAttribute(): float
    {
        return $this->invoice_total - $this->invoice_paid;
    }

    /**
     * Scope a query to only include purchase orders.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopePurchaseOrders($query)
    {
        return $query->where('invoice_type', 1);
    }

    /**
     * Scope a query to only include purchase returns.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopePurchaseReturns($query)
    {
        return $query->where('invoice_type', 2);
    }

    /**
     * Scope a query to only include open purchase orders.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeOpen($query)
    {
        return $query->where('invoice_status', 2);
    }

    /**
     * Scope a query to only include purchase orders of a specific vendor.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @param  int  $vendorId
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeOfVendor($query, $vendorId)
    {
        return $query->where('vendor_id', $vendorId);
    }
}