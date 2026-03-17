<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class StockAdjust extends Model
{
    use HasFactory;

    /**
     * The table associated with the model.
     *
     * @var string
     */
    protected $table = 'stock_adjust';

    /**
     * The primary key associated with the table.
     *
     * @var string
     */
    protected $primaryKey = 'adjust_id';

    /**
     * Indicates if the model should be timestamped.
     *
     * @var bool
     */
    public $timestamps = false;

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'batch_id',
        'item_id',
        'qty',
        'conv_from',
        'adjust_amount',
        'acc_id',
        'memos',
        'updated_date',
    ];

    /**
     * The attributes that should be cast.
     *
     * @var array<string, string>
     */
    protected $casts = [
        'batch_id' => 'integer',
        'item_id' => 'integer',
        'qty' => 'double',
        'conv_from' => 'double',
        'adjust_amount' => 'double',
        'acc_id' => 'integer',
        'updated_date' => 'datetime',
    ];

    /**
     * Get the product associated with this adjustment.
     */
    public function product()
    {
        return $this->belongsTo(Products::class, 'item_id', 'id');
    }

    /**
     * Get the account associated with this adjustment.
     */
    public function account()
    {
        return $this->belongsTo(AccountChart::class, 'acc_id', 'acc_id');
    }

    /**
     * Scope to get adjustments by batch.
     */
    public function scopeByBatch($query, $batchId)
    {
        return $query->where('batch_id', $batchId);
    }

    /**
     * Scope to get adjustments by item.
     */
    public function scopeByItem($query, $itemId)
    {
        return $query->where('item_id', $itemId);
    }

    /**
     * Scope to get adjustments within date range.
     */
    public function scopeDateRange($query, $startDate, $endDate)
    {
        return $query->whereBetween('updated_date', [$startDate, $endDate]);
    }
}