<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class POSInvoice extends Model
{
    use SoftDeletes;

    /**
     * The table associated with the model.
     *
     * @var string
     */
    protected $table = 'pos_invoice';

    /**
     * The primary key associated with the table.
     *
     * @var string
     */
    protected $primaryKey = 'invoice_id';

    /**
     * The attributes that are mass assignable.
     *
     * @var array
     */
    protected $fillable = [
        'invoice_no',
        'user_id',
        'invoice_type',
        'cust_id',
        'cust_name',
        'cust_mobile_no',
        'salesrep_id',
        'invoice_name',
        'invoice_date',
        'invoice_status',
        'payment_method',
        'discount',
        'discount_invoice',
        'invoice_total',
        'invoice_paid',
        'paid_date',
        'updated_date',
        'price_level_id',
        'so_location_id',
        'in_print',
        'in_email',
        'last_po_id',
        'custom',
        'sale_return',
        'previous_balance',
        'deleted_at',
    ];

    /**
     * The attributes that should be cast to native types.
     *
     * @var array
     */
    protected $casts = [
        'invoice_date' => 'datetime',
        'paid_date' => 'datetime',
        'updated_date' => 'datetime',
        'in_print' => 'boolean',
        'in_email' => 'boolean',
        'sale_return' => 'boolean',
    ];

    /**
     * The attributes that should be mutated to dates.
     *
     * @var array
     */
    protected $dates = [
        'invoice_date',
        'paid_date',
        'updated_date',
        'deleted_at',
    ];

    /**
     * Get the customer associated with the invoice.
     */
    public function customer()
    {
        return $this->belongsTo(Customer::class, 'cust_id');
    }

    /**
     * Get the sales representative associated with the invoice.
     */
    public function salesRep()
    {
        return $this->belongsTo(SalesRep::class, 'salesrep_id');
    }

    /**
     * Get the user who created the invoice.
     */
    public function user()
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the price level associated with the invoice.
     */
    public function priceLevel()
    {
        return $this->belongsTo(PriceLevel::class, 'price_level_id');
    }

 
    /**
     * Calculate remaining balance
     */
    public function getRemainingBalanceAttribute()
    {
        return $this->invoice_total - $this->invoice_paid;
    }
}