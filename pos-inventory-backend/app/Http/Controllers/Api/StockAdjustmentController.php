<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StockAdjust;
use App\Models\Products;
use App\Models\AccountJournal;
use App\Models\ItemWarehouse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StockAdjustmentController extends Controller
{
    /**
     * Save stock adjustment
     */
    public function saveAdjustStock(Request $request)
    {
        $validated = $request->validate([
            'adjustment_type' => 'required|in:Quantity,Value',
            'adjustment_date' => 'required|date',
            'ref_no' => 'nullable|string',
            'adjustment_account' => 'required|string',
            'memo' => 'nullable|string',
            'warehouse_id' => 'nullable|integer',
            'items' => 'required|array',
            'items.*.product_id' => 'required|exists:item,id',
            'items.*.current_qty' => 'required|numeric',
            'items.*.new_qty' => 'required|numeric',
            'items.*.qty_difference' => 'required|numeric',
            'items.*.purchase_price' => 'required|numeric',
            'items.*.item_name' => 'required|string',
            'items.*.conv_from' => 'nullable|numeric',
            'items.*.adjust_id' => 'nullable|integer',
        ]);

        DB::beginTransaction();
        try {
            // Prepare data in the format your existing method expects
            $data = [
                'date' => $validated['adjustment_date'],
                'adjust_account' => $this->getAccountId($validated['adjustment_account']),
                'memo' => $validated['memo'] ?? '',
                'warehouse_id' => $validated['warehouse_id'] ?? 1, // Default warehouse
                'adjustType' => $validated['adjustment_type'] === 'Quantity' ? 1 : 2,
            ];

            // Transform items to match your existing format
            $items = collect($validated['items'])->map(function ($item) {
                return (object) [
                    'id' => $item['product_id'],
                    'item' => $item['item_name'],
                    'qtyDiff' => $item['qty_difference'],
                    'conv_from' => $item['conv_from'] ?? 1,
                    'adjust_id' => $item['adjust_id'] ?? 0,
                    'qty' => $item['current_qty'],
                    'newValue' => isset($item['new_value']) ? $item['new_value'] : 
                                 ($item['new_qty'] * $item['purchase_price']),
                ];
            })->toArray();

            // Call the main adjustment method
            $this->processAdjustment($data, $items);

            DB::commit();
            return response()->json([
                'success' => true,
                'message' => 'Stock adjustment saved successfully'
            ]);

        } catch (\Exception $e) {
            DB::rollback();
            return response()->json([
                'success' => false,
                'message' => 'Failed to save adjustment: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Process the stock adjustment (converted from your existing PHP code)
     */
    private function processAdjustment($data, $items)
    {
        $date = $data['date'];
        $account = $data['adjust_account'];
        $memos = $data['memo'];
        $ware_id = $data['warehouse_id'];
        $adjustType = $data['adjustType'];
        
        // Get next batch ID
        $batch_id = $this->getBatchId() + 1;

        if ($adjustType == 1) { // Quantity Adjustment
            foreach ($items as $item) {
                $qty = $item->qtyDiff;
                $conv_qty = $qty * $item->conv_from;
                $total_asset = $conv_qty * $this->getPurchasePrice($item->id);

                if ($item->adjust_id == 0) {
                    // New adjustment
                    $adjustment = StockAdjust::create([
                        'batch_id' => $batch_id,
                        'qty' => $qty,
                        'conv_from' => $item->conv_from,
                        'item_id' => $item->id,
                        'acc_id' => $account,
                        'updated_date' => $date,
                        'memos' => $memos,
                    ]);

                    $adjust_id = $adjustment->adjust_id;

                    // Create journal entries
                    $journal1 = AccountJournal::create([
                        'acc_id' => $account,
                        'journal_amount' => -1 * $total_asset,
                        'journal_details' => 'Stock Adjusted',
                        'item_id' => $item->id,
                        'inv_id' => 'A' . $adjust_id,
                        'currency_rate' => 1,
                        'currency_id' => 1,
                        'type' => 'A',
                        'time'=> now()->format('H:i:s'),
                        'entry_date' => $date,
                    ]);

                    // Update ref_id
                    $journal1->update(['ref_id' => $journal1->journal_id]);

                    // Counter journal entry
                    AccountJournal::create([
                        'acc_id' => 1, // Inventory account
                        'journal_amount' => $total_asset,
                        'journal_details' => $item->item . ' Inventory Adjusted',
                        'inv_id' => 'A' . $adjust_id,
                        'ref_id' => $journal1->journal_id,
                        'currency_rate' => 1,
                        'type' => 'A',
                        'time'=> now()->format('H:i:s'),
                        'currency_id' => 1,
                        'entry_date' => $date,
                    ]);

                    // Add to warehouse
                    ItemWarehouse::create([
                        'inv_id' => 0,
                        'item_id' => $item->id,
                        'qty' => $qty,
                        'conv_from' => $item->conv_from,
                        'warehouse_id' => $ware_id,
                        'unit_id' => 1,
                        'invoice_type' => 7,
                        'invoice_status' => '{{Stock Adjust}}',
                        'inv_date' => now()->format('Y-m-d'),
                    ]);

                    // Update product quantity
                    Products::where('id', $item->id)
                        ->increment('quantity', $qty);

                } else {
                    // Update existing adjustment
                    StockAdjust::where('adjust_id', $item->adjust_id)
                        ->update([
                            'qty' => $qty,
                            'acc_id' => $account,
                            'updated_date' => $date,
                        ]);

                    ItemWarehouse::create([
                        'inv_id' => 0,
                        'item_id' => $item->id,
                        'qty' => $qty,
                        'conv_from' => 1,
                        'warehouse_id' => $ware_id,
                        'unit_id' => 1,
                        'invoice_type' => 7,
                        'invoice_status' => '{{Stock Adjust}}',
                        'inv_date' => now()->format('Y-m-d'),
                    ]);

                    // Update journal entries
                    AccountJournal::where('inv_id', 'A' . $item->adjust_id)
                        ->where('journal_amount', '<', 0)
                        ->where('type', 'A')
                        ->update([
                            'acc_id' => $account,
                            'journal_amount' => -1 * $total_asset,
                            'item_id' => $item->id,
                            'entry_date' => $date,
                        ]);

                    AccountJournal::where('inv_id', 'A' . $item->adjust_id)
                        ->where('acc_id', 1)
                        ->where('type', 'A')
                        ->update([
                            'journal_amount' => $total_asset,
                            'item_id' => $item->id,
                            'journal_details' => $item->item . ' Inventory Adjusted',
                            'entry_date' => $date,
                        ]);

                    // Update product quantity
                    Products::where('id', $item->id)
                        ->update(['quantity' => DB::raw('quantity + ' . $qty)]);
                }
            }

        } elseif ($adjustType == 2) { // Value Adjustment
            foreach ($items as $item) {
                // Get old value
                $oldValue = DB::table('products as i')
                    ->join('item_warehouse as w', 'w.item_id', '=', 'i.id')
                    ->where('i.id', $item->id)
                    ->selectRaw('SUM(i.avg_cost * w.qty) as amt')
                    ->first();

                $oldV = number_format($oldValue->amt ?? 0, 2, '.', '');
                $newV = number_format($item->newValue, 2, '.', '');
                $updateCost = $item->newValue / max($item->qty, 1);
                $NetAmount = $newV - $oldV;

                // Create adjustment record
                $adjustment = StockAdjust::create([
                    'batch_id' => $batch_id,
                    'qty' => 0,
                    'conv_from' => 0,
                    'item_id' => $item->id,
                    'acc_id' => $account,
                    'updated_date' => $date,
                    'memos' => $memos,
                    'adjust_amount' => $item->newValue,
                ]);

                $adjust_id = $adjustment->adjust_id;

                // Update product avg cost
                Products::where('id', $item->id)
                    ->update(['avg_cost' => $updateCost]);

                // Create journal entries
                $journal1 = AccountJournal::create([
                    'acc_id' => $account,
                    'journal_amount' => -1 * $NetAmount,
                    'journal_details' => 'Stock Adjusted',
                    'item_id' => $item->id,
                    'inv_id' => 'A' . $adjust_id,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'A',
                    'time'=> now()->format('H:i:s'),
                    'entry_date' => $date,
                ]);

                $journal1->update(['ref_id' => $journal1->journal_id]);

                AccountJournal::create([
                    'acc_id' => 1,
                    'journal_amount' => $NetAmount,
                    'journal_details' => $item->item . ' Inventory Adjusted',
                    'inv_id' => 'A' . $adjust_id,
                    'ref_id' => $journal1->journal_id,
                    'currency_rate' => 1,
                    'type' => 'A',
                    'time'=> now()->format('H:i:s'),
                    'currency_id' => 1,
                    'entry_date' => $date,
                ]);
            }
        }
    }

    /**
     * Get the next batch ID
     */
    private function getBatchId()
    {
        $maxBatchId = StockAdjust::max('batch_id');
        return $maxBatchId ?? 0;
    }

    /**
     * Get purchase price for an item
     */
    private function getPurchasePrice($item_id)
    {
        $product = Products::find($item_id);
        if (!$product) {
            return 0;
        }
        return $product->avg_cost > 0 ? $product->avg_cost : $product->opening_cost;
    }

    /**
     * Convert account name to account ID
     */
    private function getAccountId($accountName)
    {
        // Map account names to IDs based on your system
        $accountMap = [
            'Opening Balance Equity' => 2,
            'Inventory Adjustments' => 3,
            'Inventory Shrinkage' => 4,
        ];
        
        return $accountMap[$accountName] ?? 2; // Default to Opening Balance Equity
    }
}