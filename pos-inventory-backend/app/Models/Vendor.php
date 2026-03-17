<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Vendor extends Model
{
    protected $table = 'vendor';
    protected $primaryKey = 'vendor_id';
    public $incrementing = true;
    protected $keyType = 'int';
    
    protected $fillable = [
        'vendor_acc_id',
        'vendor_name',
        'vendor_ct_name',
        'vendor_status',
        'vendor_phone',
        'vendor_fax',
        'vendor_email',
        'vendor_mobile',
        'vendor_address',
        'vendor_image',
    ];

    protected $casts = [
        'vendor_status' => 'integer',
    ];

    /**
     * Get the account chart associated with the vendor.
     *
     * @return BelongsTo
     */
    public function account(): BelongsTo
    {
        return $this->belongsTo(AccountChart::class, 'vendor_acc_id', 'acc_id');
    }

    /**
     * Get the purchase orders for the vendor.
     *
     * @return \Illuminate\Database\Eloquent\Relations\HasMany
     */
    public function purchaseOrders()
    {
        return $this->hasMany(PurchaseOrder::class, 'vendor_id', 'vendor_id');
    }

    /**
     * Get the opening balance from the associated account.
     *
     * @return float
     */
    public function getOpeningBalanceAttribute(): float
    {
        return $this->account ? (float) $this->account->opening_balance : 0;
    }

    /**
     * Get the current balance from the associated account.
     *
     * @return float
     */
    public function getCurrentBalanceAttribute(): float
    {
        return $this->account ? (float) $this->account->balance : 0;
    }

    /**
     * Get the formatted vendor name with special characters handled.
     *
     * @return string
     */
    public function getFormattedNameAttribute(): string
    {
        $name = str_replace("&amp;", '&', $this->vendor_name);
        return str_replace("&quot;", '"', $name);
    }

    /**
     * Scope a query to only include active vendors.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeActive($query)
    {
        return $query->where('vendor_status', 1);
    }
}