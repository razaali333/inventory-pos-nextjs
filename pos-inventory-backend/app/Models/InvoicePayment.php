<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class InvoicePayment extends Model
{
    /**
     * The table associated with the model.
     *
     * @var string
     */
    protected $table = 'invoice_payment';

    /**
     * The attributes that are mass assignable.
     *
     * @var array
     */
    protected $fillable = [
        'inv_id',
        'pay_method',
        'pay_date',
        'pay_amount',
        'pay_remarks',
        'invoice_type',
    ];

    /**
     * The attributes that should be cast to native types.
     *
     * @var array
     */
    protected $casts = [
        'pay_date' => 'datetime',
        'pay_amount' => 'decimal:2',
        'pay_method' => 'integer',
        'invoice_type' => 'integer',
    ];

    /**
     * Get the invoice associated with the payment.
     */
    public function invoice()
    {
        return $this->belongsTo(POSInvoice::class, 'inv_id');
    }
}