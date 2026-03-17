<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Customer extends Model
{
    protected $table = 'customer'; // Explicitly define table name if different from class name
    protected $primaryKey = 'cust_id'; // Define custom primary key
    public $incrementing = true; // Auto-increment is enabled
    protected $keyType = 'int'; // Primary key type

    protected $fillable = [
        'cust_acc_id',
        'cust_name',
        'cust_group_id',
        'cust_type_id',
        'cust_ct_name',
        'cust_phone',
        'cust_mobile',
        'cust_fax',
        'cust_email',
        'cust_address',
        'cust_cnic',
        'cust_price_level',
        'cust_credit_limit',
        'order_no',
        'cust_status',
        'cust_image',
    ];

    protected $casts = [
        'cust_status' => 'boolean',
        'cust_credit_limit' => 'float',
        'order_no' => 'integer',
        'cust_price_level' => 'integer',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    protected $attributes = [
        'cust_status' => 1, // Default value
    ];

    /**
     * Get the customer type associated with the customer.
     */
    public function customerType(): BelongsTo
    {
        return $this->belongsTo(CustomerType::class, 'cust_type_id', 'id');
    }

    /**
     * Get the customer group associated with the customer.
     */
    public function customerGroup(): BelongsTo
    {
        return $this->belongsTo(CustomerGroup::class, 'cust_group_id', 'id');
    }

    /**
     * Get the account associated with the customer.
     */
    public function account(): BelongsTo
    {
        return $this->belongsTo(AccountChart::class, 'cust_acc_id', 'acc_id');
    }
}