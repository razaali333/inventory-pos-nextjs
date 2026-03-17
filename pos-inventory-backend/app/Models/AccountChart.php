<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class AccountChart extends Model
{
    protected $table = 'account_chart'; // Explicitly define table name
    protected $primaryKey = 'acc_id'; // Define custom primary key
    public $incrementing = true; // Auto-increment is enabled
    protected $keyType = 'int'; // Primary key type

    protected $fillable = [
        'acc_name',
        'acc_description',
        'acc_type_id',
        'acc_type',
        'opening_balance',
        'balance',
        'acc_status',
        'acc_cat_id',
        'inTrail',
    ];

    protected $casts = [
        'acc_status' => 'boolean',
        'inTrail' => 'boolean',
        'opening_balance' => 'float',
        'balance' => 'float',
        'last_changed' => 'datetime',
    ];

    /**
     * Get the account type associated with the account.
     */
    public function accountType(): BelongsTo
    {
        return $this->belongsTo(AccountType::class, 'acc_type_id', 'acc_type_id');
    }

    /**
     * Get the account category associated with the account.
     */
    public function accountCategory(): BelongsTo
    {
        return $this->belongsTo(AccountCategory::class, 'acc_cat_id', 'id');
    }

     public function customer(): HasOne
    {
        return $this->hasOne(Customer::class, 'cust_acc_id', 'acc_id');
    }
}