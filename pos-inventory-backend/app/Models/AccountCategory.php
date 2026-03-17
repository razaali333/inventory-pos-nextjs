<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AccountCategory extends Model
{
    protected $table = 'account_categories'; // Explicitly define table name
    protected $primaryKey = 'id'; // Default primary key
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
     * Get the accounts associated with this account category.
     */
    public function accounts(): HasMany
    {
        return $this->hasMany(AccountChart::class, 'acc_cat_id', 'id');
    }
}