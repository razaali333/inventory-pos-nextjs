<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Currency extends Model
{
    protected $table = 'currency'; // Explicitly define table name
    protected $primaryKey = 'currency_id'; // Default primary key
    public $incrementing = true; // Auto-increment is enabled
    protected $keyType = 'int'; // Primary key type

    protected $fillable = [
        'title',
        'code',
        'symbol_left',
        'symbol_right',
        'rate',
        'status',
    ];

    protected $casts = [
        'status' => 'boolean',
        'rate' => 'float',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    protected $attributes = [
        'status' => 1, // Default value for active status
    ];

    /**
     * Scope a query to only include active currencies.
     */
    public function scopeActive($query)
    {
        return $query->where('status', 1);
    }
}