<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AccountType extends Model
{
    protected $table = 'account_type'; // Explicitly define table name
    protected $primaryKey = 'acc_type_id'; // Default primary key
    public $incrementing = true; // Auto-increment is enabled
    protected $keyType = 'int'; // Primary key type

    protected $fillable = [
        'name',
        'description',
        'status',
    ];

    protected $casts = [
        'status' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    protected $attributes = [
        'status' => 1, // Default value for active status
    ];

    /**
     * Get the accounts associated with this account type.
     */
    public function accounts(): HasMany
    {
        return $this->hasMany(AccountChart::class, 'acc_type_id', 'id');
    }
}