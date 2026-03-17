<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class PurchaseOrderReceive extends Model
{
    protected $table = 'po_receive';
    protected $primaryKey = 'rec_id';
    public $incrementing = true;
    protected $keyType = 'int';
    
    protected $fillable = [
        'po_id',
        'rec_item_id',
        'quantity',
        'rec_quantity',
        'rec_warehouse',
        'rec_date',
        'rec_complete',
        'rec_notes',
        'rec_received_by',
    ];

    protected $casts = [
        'quantity' => 'float',
        'rec_quantity' => 'float',
        'rec_warehouse' => 'integer',
        'rec_date' => 'date',
        'rec_complete' => 'boolean',
    ];

    /**
     * Get the purchase order that owns the receive record.
     *
     * @return BelongsTo
     */
    public function purchaseOrder(): BelongsTo
    {
        return $this->belongsTo(PurchaseOrder::class, 'po_id', 'invoice_id');
    }

    /**
     * Get the item that owns the receive record.
     *
     * @return BelongsTo
     */
    public function item(): BelongsTo
    {
        return $this->belongsTo(Products::class, 'rec_item_id', 'id');
    }

    /**
     * Get the warehouse that owns the receive record.
     *
     * @return BelongsTo
     */
    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'rec_warehouse', 'warehouse_id');
    }

    /**
     * Get the user who received the items.
     *
     * @return BelongsTo
     */
    public function receivedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'rec_received_by', 'id');
    }

    /**
     * Get the quality checks for this receive record.
     *
     * @return HasMany
     */
 

    /**
     * Get the formatted receive date.
     *
     * @return string
     */
    public function getFormattedDateAttribute(): string
    {
        return $this->rec_date->format('d M Y');
    }

    /**
     * Get the status text.
     *
     * @return string
     */
    public function getStatusTextAttribute(): string
    {
        return $this->rec_complete ? 'Completed' : 'Partial';
    }

    /**
     * Get the remaining quantity to receive.
     *
     * @return float
     */
    public function getRemainingQuantityAttribute(): float
    {
        $purchaseOrderDetail = $this->purchaseOrder->details()
            ->where('inv_item_id', $this->rec_item_id)
            ->first();

        if (!$purchaseOrderDetail) {
            return 0;
        }

        $totalReceived = PurchaseOrderReceive::where('po_id', $this->po_id)
            ->where('rec_item_id', $this->rec_item_id)
            ->sum('rec_quantity');

        return $purchaseOrderDetail->inv_item_quantity - $totalReceived;
    }

    /**
     * Get the receive percentage.
     *
     * @return float
     */
    public function getReceivePercentageAttribute(): float
    {
        $purchaseOrderDetail = $this->purchaseOrder->details()
            ->where('inv_item_id', $this->rec_item_id)
            ->first();

        if (!$purchaseOrderDetail || $purchaseOrderDetail->inv_item_quantity == 0) {
            return 0;
        }

        $totalReceived = PurchaseOrderReceive::where('po_id', $this->po_id)
            ->where('rec_item_id', $this->rec_item_id)
            ->sum('rec_quantity');

        return min(100, ($totalReceived / $purchaseOrderDetail->inv_item_quantity) * 100);
    }

    /**
     * Scope a query to only include completed receives.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeCompleted($query)
    {
        return $query->where('rec_complete', true);
    }

    /**
     * Scope a query to only include partial receives.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopePartial($query)
    {
        return $query->where('rec_complete', false);
    }

    /**
     * Scope a query to only include receives for a specific purchase order.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @param  int  $poId
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeForPurchaseOrder($query, $poId)
    {
        return $query->where('po_id', $poId);
    }

    /**
     * Scope a query to only include receives for a specific item.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @param  int  $itemId
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeForItem($query, $itemId)
    {
        return $query->where('rec_item_id', $itemId);
    }

    /**
     * Scope a query to only include receives for a specific warehouse.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @param  int  $warehouseId
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeForWarehouse($query, $warehouseId)
    {
        return $query->where('rec_warehouse', $warehouseId);
    }

    /**
     * Scope a query to only include receives within a date range.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @param  string  $startDate
     * @param  string  $endDate
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeBetweenDates($query, $startDate, $endDate)
    {
        return $query->whereBetween('rec_date', [$startDate, $endDate]);
    }

    /**
     * Scope a query to search receives by item name or PO number.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @param  string  $search
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeSearch($query, $search)
    {
        return $query->where(function ($q) use ($search) {
            $q->whereHas('item', function ($itemQuery) use ($search) {
                $itemQuery->where('item_name', 'like', "%{$search}%");
            })
            ->orWhereHas('purchaseOrder', function ($poQuery) use ($search) {
                $poQuery->where('invoice_no', 'like', "%{$search}%");
            });
        });
    }

    /**
     * Mark the receive as completed.
     *
     * @return bool
     */
    public function markAsCompleted(): bool
    {
        return $this->update(['rec_complete' => true]);
    }

    /**
     * Mark the receive as partial.
     *
     * @return bool
     */
    public function markAsPartial(): bool
    {
        return $this->update(['rec_complete' => false]);
    }

    /**
     * Check if the receive can be edited.
     *
     * @return bool
     */
    public function canBeEdited(): bool
    {
        // Add business logic here, e.g., check if it's within a certain time period
        return $this->rec_date >= now()->subDays(7); // Can be edited within 7 days
    }

    /**
     * Get the receive summary for a purchase order.
     *
     * @param  int  $poId
     * @return array
     */
    public static function getReceiveSummary(int $poId): array
    {
        $summary = DB::table('po_receive as pr')
            ->join('po_invoice_detail as pod', 'pr.rec_item_id', '=', 'pod.inv_item_id')
            ->where('pr.po_id', $poId)
            ->select(
                'pr.rec_item_id',
                DB::raw('SUM(pr.rec_quantity) as total_received'),
                'pod.inv_item_quantity as ordered_quantity',
                DB::raw('(SUM(pr.rec_quantity) / pod.inv_item_quantity) * 100 as receive_percentage')
            )
            ->groupBy('pr.rec_item_id', 'pod.inv_item_quantity')
            ->get();

        return $summary->toArray();
    }
}