<?php

namespace App\Traits;

use Illuminate\Container\Attributes\Log;
use Illuminate\Support\Facades\DB;

trait CalculatesAverageCost
{
    /**
     * Update average cost for an item using weighted average method
     * This calculates the rolling average cost based on purchases and current inventory
     */
    public function updateAvgCost($itemId)
    {
        DB::beginTransaction();
        try {
            // Get current item data
            $item = DB::table('item')
                ->where('id', $itemId)
                ->select('quantity', 'avg_cost', 'opening_cost')
                ->first();
            
            if (!$item) {
                return;
            }
            
            // Get all purchase records in chronological order
            $purchases = DB::table('po_invoice_detail as pd')
                ->leftJoin('po_invoice as inv', 'pd.inv_id', '=', 'inv.invoice_id')
                ->where('pd.inv_item_id', $itemId)
                ->where('inv.invoice_status', '>', 0) // Only completed purchases
                ->orderBy('inv.invoice_date', 'asc')
                ->orderBy('inv.invoice_id', 'asc')
                ->select(
                    'pd.inv_item_quantity as qty',
                    'pd.item_purchase_price as unit_cost', // Use purchase price per unit
                    'inv.invoice_date as purchase_date',
                    'inv.invoice_id'
                )
                ->get();
            
            // Get opening balance (initial stock)
            $openingQty = $item->quantity ?? 0;
            $openingCost = $item->opening_cost ?? 0;
            
            // Get stock adjustments
            $adjustments = DB::table('stock_adjust')
                ->where('item_id', $itemId)
                ->select(
                    DB::raw('SUM(CASE WHEN qty > 0 THEN qty * conv_from ELSE 0 END) as positive_qty'),
                    DB::raw('SUM(CASE WHEN qty < 0 THEN ABS(qty * conv_from) ELSE 0 END) as negative_qty'),
                    DB::raw('AVG(adjust_amount / NULLIF(qty * conv_from, 0)) as avg_adjust_cost')
                )
                ->first();
            
            $positiveAdjustQty = $adjustments->positive_qty ?? 0;
            $negativeAdjustQty = $adjustments->negative_qty ?? 0;
            
            // Calculate weighted average cost
            $totalQty = $openingQty + $positiveAdjustQty;
            $totalValue = ($openingQty * $openingCost) + 
                         ($positiveAdjustQty * ($adjustments->avg_adjust_cost ?? $openingCost));
            
            // Process each purchase
            foreach ($purchases as $purchase) {
                // Add purchase to running totals
                $purchaseQty = $purchase->qty;
                $purchaseCost = $purchase->unit_cost;
                
                // Only add to average if it's a positive quantity (purchase, not return)
                if ($purchaseQty > 0) {
                    $totalValue += ($purchaseQty * $purchaseCost);
                    $totalQty += $purchaseQty;
                }
            }
            
            // Calculate current stock on hand
            $soldQty = DB::table('pos_invoice_detail as pid')
                ->leftJoin('pos_invoice as p', 'p.invoice_id', '=', 'pid.inv_id')
                ->where('pid.inv_item_id', $itemId)
                ->where('p.invoice_status', '>=', 2) // Completed sales only
                ->where('p.invoice_type', '!=', 3) // Exclude returns
                ->sum('pid.inv_item_quantity') ?? 0;
            
            $returnQty = DB::table('pos_invoice_detail as pid')
                ->leftJoin('pos_invoice as p', 'p.invoice_id', '=', 'pid.inv_id')
                ->where('pid.inv_item_id', $itemId)
                ->where('p.invoice_type', 3) // Sale returns
                ->sum(DB::raw('ABS(pid.inv_item_quantity)')) ?? 0;
            
            // Current stock = Opening + Purchases + Positive Adjustments + Returns - Sales - Negative Adjustments
            $currentStock = $totalQty + $returnQty - $soldQty - $negativeAdjustQty;
            
            // Calculate weighted average cost
            $avgCost = $totalQty > 0 ? $totalValue / $totalQty : $openingCost;
            
            // Ensure average cost is not negative
            $avgCost = max(0, $avgCost);
            
            // Update the item with new average cost and current quantity
            DB::table('item')
                ->where('id', $itemId)
                ->update([
                    'avg_cost' => round($avgCost, 2),
                    'quantity' => max(0, $currentStock), // Ensure quantity doesn't go negative
                    'updated_at' => now()
                ]);
            
            DB::commit();
            
            return [
                'avg_cost' => round($avgCost, 2),
                'current_stock' => $currentStock
            ];
            
        } catch (\Exception $e) {
            DB::rollback();
            Log::error('Error updating average cost for item ' . $itemId . ': ' . $e->getMessage());
            throw $e;
        }
    }
    
    /**
     * Alternative method: Update average cost after a specific transaction
     * More efficient for real-time updates
     */
    public function updateAvgCostAfterTransaction($itemId, $transactionType, $qty, $unitCost = null)
    {
        $item = DB::table('item')
            ->where('id', $itemId)
            ->select('quantity', 'avg_cost')
            ->lockForUpdate() // Prevent concurrent updates
            ->first();
        
        if (!$item) {
            return;
        }
        
        $currentQty = $item->quantity;
        $currentAvgCost = $item->avg_cost;
        $newQty = $currentQty;
        $newAvgCost = $currentAvgCost;
        
        switch ($transactionType) {
            case 'purchase':
                // Weighted average: ((old_qty * old_cost) + (new_qty * new_cost)) / total_qty
                if ($qty > 0 && $unitCost !== null) {
                    $totalValue = ($currentQty * $currentAvgCost) + ($qty * $unitCost);
                    $newQty = $currentQty + $qty;
                    $newAvgCost = $newQty > 0 ? $totalValue / $newQty : $currentAvgCost;
                }
                break;
                
            case 'sale':
                // Sales don't affect average cost, only quantity
                $newQty = $currentQty - $qty;
                break;
                
            case 'return':
                // Returns add back to inventory at current average cost
                $newQty = $currentQty + $qty;
                break;
                
            case 'adjustment':
                // Adjustments can affect both quantity and cost
                if ($unitCost !== null && $qty > 0) {
                    // Positive adjustment with cost
                    $totalValue = ($currentQty * $currentAvgCost) + ($qty * $unitCost);
                    $newQty = $currentQty + $qty;
                    $newAvgCost = $newQty > 0 ? $totalValue / $newQty : $currentAvgCost;
                } else {
                    // Simple quantity adjustment
                    $newQty = $currentQty + $qty;
                }
                break;
        }
        
        // Update the product
        DB::table('item')
            ->where('id', $itemId)
            ->update([
                'quantity' => max(0, $newQty),
                'avg_cost' => round($newAvgCost, 2),
                'updated_at' => now()
            ]);
        
        return [
            'avg_cost' => round($newAvgCost, 2),
            'quantity' => max(0, $newQty)
        ];
    }
}
