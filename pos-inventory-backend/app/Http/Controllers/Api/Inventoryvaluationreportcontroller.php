<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class InventoryValuationReportController extends Controller
{
    /**
     * Generate Inventory Valuation Detail Report
     * Report ID: 33
     * Shows detailed transaction history with running average cost and asset value
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getInventoryValuation(Request $request): JsonResponse
    {
        $request->validate([
            'report_name' => 'required|string',
            'start_date' => 'required|string',
            'end_date' => 'required|string',
            'product_id' => 'nullable|string',
            'category_id' => 'nullable|string',
            'warehouse' => 'nullable|string',
            'units' => 'nullable|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => '33',
            'report_name' => $postData['report_name'],
            'start_date' => $postData['start_date'],
            'end_date' => $postData['end_date'],
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        $reportLines = $this->getInventoryItems($postData);
        
        $category = '';
        $categoryQty = 0;
        $categoryAssetValue = 0;
        $totalQty = 0;
        $totalAssetValue = 0;

        foreach ($reportLines as $result) {
            // Handle category change
            if ($category != $result->item_name) {
                if ($categoryQty != 0) {
                    $report['records'][] = [
                        'cat_total' => 'Total ' . $category,
                        'cat_qty' => $categoryQty,
                        'cat_asset_value' => number_format($categoryAssetValue, 2, '.', ''),
                        'cat_on_hand' => number_format($categoryQty, 2, '.', ''),
                        'is_type' => 'cat_total'
                    ];
                    
                    $categoryQty = 0;
                    $categoryAssetValue = 0;
                }

                $category = $result->item_name;
                $report['records'][] = [
                    'category_name' => $category,
                    'is_type' => 'category'
                ];
            }

            $resultItems = $this->getValuationDetail($result->id, $postData);
            
            $sdate = date('Y-m-d', strtotime('-1 day', strtotime($postData['start_date'])));
            
            $_data = [
                'category_id' => $result->category_id,
                'product_id' => $result->id,
                'end_date' => $sdate
            ];
            
            $purchaseQty = $this->getPurchaseItems($result->id, $_data);
            $saleQty = $this->getSaleItems($result->id, $_data);
            $adjustQty = $this->getAdjustItems($result->id, $_data);
            
            $qtyOnHand = $adjustQty + $purchaseQty - $saleQty;

            foreach ($resultItems as $rec) {
                $custName = $this->getTransactionName($rec);
                $itemQty = $this->getQty($rec, $postData['warehouse']);
                $qtyOnHand = $qtyOnHand + $itemQty;
                $cost = $this->getCost($rec, $itemQty);
                
                $avgCost = $this->calculateAvgCost($rec, $result->id, $itemQty, $postData, $sdate);
                
                $assetValue = $avgCost * $qtyOnHand;

                if ($itemQty != 0) {
                    $report['records'][] = [
                        'item_id' => $rec->journal_id,
                        'item_detail' => $this->getItemDetail($rec),
                        'num' => $this->getNum($rec),
                        'item_date' => date('d-m-Y', strtotime($rec->entry_date)),
                        'item_qty' => number_format($itemQty, 2, '.', ''),
                        'cust_name' => $custName,
                        'item_cost' => $cost != 0 ? number_format($cost, 2, '.', '') : '',
                        'item_avg_cost' => number_format($avgCost, 2, '.', ''),
                        'item_on_hand' => number_format($qtyOnHand, 2, '.', ''),
                        'item_asset_value' => number_format($assetValue, 2, '.', ''),
                        'is_type' => 'entry'
                    ];

                    $categoryQty = $qtyOnHand;
                    $categoryAssetValue = $assetValue;
                }
            }

            if ($categoryQty == 0) {
                array_pop($report['records']);
            }

            $totalQty += $categoryQty;
            $totalAssetValue += $categoryAssetValue;
        }

        // Add final category total
        if ($categoryQty > 0) {
            $report['records'][] = [
                'cat_total' => 'Total ' . $category,
                'cat_qty' => $categoryQty,
                'cat_asset_value' => number_format($categoryAssetValue, 2, '.', ''),
                'cat_on_hand' => number_format($categoryQty, 2, '.', ''),
                'is_type' => 'cat_total'
            ];
        }

        // Add grand total
        $report['records'][] = [
            'total' => 'Total',
            'total_qty' => $totalQty,
            'total_asset_value' => number_format($totalAssetValue, 2, '.', ''),
            'total_on_hand' => number_format($totalQty, 2, '.', ''),
            'is_type' => 'total'
        ];

        return response()->json($report);
    }

    /**
     * Get inventory items based on filters
     */
    private function getInventoryItems(array $data)
    {
        $searchCategory = '';
        $searchProduct = '';
        $dateRange = '';

        if (!empty($data['category_id'])) {
            $searchCategory = " AND i.category_id = '{$data['category_id']}'";
        }

        if (isset($data['end_date']) && !empty($data['end_date'])) {
            $parts = explode('-', $data['end_date']);
            if (count($parts) === 3) {
                $endDate = $parts[2] . '-' . $parts[1] . '-' . $parts[0];
            } else {
                $endDate = $data['end_date'];
            }
            $dateRange = " AND DATE(i.added_date) <= '{$endDate}'";
        }

        if (isset($data['product_id']) && !empty($data['product_id'])) {
            $searchProduct = " AND i.id = '{$data['product_id']}'";
        }

        $sql = "SELECT i.*, c.name as category, c.id as category_id, i.item_name
                FROM item i
                LEFT JOIN category c ON (c.id = i.category_id)
                WHERE i.item_status = '1' {$searchCategory} {$searchProduct} {$dateRange}
                ORDER BY c.id ASC";

        return collect(DB::select($sql));
    }

    private function getValuationDetail(int $itemId, array $data)
    {
        $dateRange = '';
        
        if (isset($data['end_date']) && isset($data['start_date'])) {
            $startParts = explode('-', $data['start_date']);
            $endParts = explode('-', $data['end_date']);
            
            $startDate = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
            $endDate = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];
            
            $dateRange = " AND DATE(entry_date) >= '{$startDate}' AND DATE(entry_date) <= '{$endDate}'";
        }

        $sql = "SELECT * FROM account_journal
                WHERE item_id = '{$itemId}' {$dateRange} 
                AND type != 'CUST_OB' AND type != 'VEND_OB'
                ORDER BY entry_date ASC, inv_id ASC";

        return collect(DB::select($sql));
    }

    private function getTransactionName($rec): string
    {
        if ($rec->inv_id < 0) {
            return $this->getCustName($rec->inv_id);
        } elseif ($rec->type == 'A') {
            return 'Stock Adjustment';
        } elseif ($rec->inv_id == 0 || $rec->type == 'E') {
            return 'Stock Entry';
        } elseif (strpos($rec->inv_id, 'A') !== false) {
            return 'Adjustment';
        } else {
            return $this->getVendName($rec->inv_id);
        }
    }

    private function calculateAvgCost($rec, int $itemId, float $itemQty, array $postData, string $sdate): float
    {
        $avgCost = 0;

        if ($rec->type == 'E') {
            $openCost = abs($rec->journal_amount ?? 0);
            if ($itemQty != 0) {
                $avgCost = $openCost / $itemQty;
            } else {
                $avgCost = $openCost;
            }
        } elseif ($rec->type == 'S' || $rec->type == 'SALE_RET') {
            $avgCost = $this->getPriceByInvoice($rec->inv_id, $itemId);
        } elseif ($rec->type == 'P') {
            $purchase = $this->getPriceByPOInvoice($itemId);
            if ($rec->inv_id == $purchase['inv_id']) {
                $avgCost = $purchase['inv_item_price'] / $purchase['conv_from'];
            } else {
                $avgCost = $this->updateAvgCost($itemId, $sdate);
            }
        } elseif ($rec->type == 'PO_RET') {
            $purchaseRet = $this->getPriceByPORetInvoice($itemId, $rec->inv_id);
            if ($rec->inv_id == $purchaseRet['inv_id']) {
                $avgCost = $purchaseRet['inv_item_price'] / $purchaseRet['conv_from'];
            } else {
                $avgCost = $this->updateAvgCost($itemId, $sdate);
            }
        } elseif ($rec->type == 'A') {
            $adjustCost = $this->getAdjustStockPrice($itemId, $rec->inv_id, $postData['start_date'], $postData['end_date']);
            if ($itemQty != 0) {
                $avgCost = -1 * $adjustCost / $itemQty;
            } else {
                $avgCost = $this->updateAvgCost($itemId, $sdate);
            }
        } else {
            $avgCost = $this->updateAvgCost($itemId, $sdate);
        }

        return $avgCost;
    }

    private function getQty($rec, $warehouseId): float
    {
        $qty = 0;
        
        if ($rec->type == 'E') {
            $qty = $this->getItemQty($rec->item_id, $warehouseId);
        } elseif (in_array($rec->type, ['S', 'POS', 'POS_RET'])) {
            $qty = $this->getSoQty(abs($rec->inv_id), $rec->item_id, $warehouseId) * -1;
        } elseif ($rec->type == 'SALE_RET') {
            // Sale Return - ALWAYS positive (adds back to stock) regardless of DB value
            $qty = abs($this->getSoQty(abs($rec->inv_id), $rec->item_id, $warehouseId));
        } elseif ($rec->type == 'P') {
            $qty = $this->getPoQty($rec->inv_id, $rec->item_id, $warehouseId);
        } elseif ($rec->type == 'PO_RET') {
            // Purchase Return - ALWAYS negative (reduces stock) regardless of DB value
            $qty = -1 * abs($this->getPoQty($rec->inv_id, $rec->item_id, $warehouseId));
        } elseif ($rec->type == 'A') {
            $adjId = (int) substr($rec->inv_id, 1);
            $qty = $this->getAdjustQty($adjId, $rec->item_id, $warehouseId);
        }
        
        return (float) $qty;
    }

    private function getCost($rec, float $qty): float
    {
        $cost = 0;
        
        if ($rec->type == 'E') {
            $cost = abs($rec->journal_amount ?? 0);
        } elseif ($rec->type == 'P') {
            $cost = $this->getPoCost($rec->inv_id, $rec->item_id);
        } elseif ($rec->type == 'PO_RET') {
            $cost = $this->getPoCost($rec->inv_id, $rec->item_id) * -1;
        }
        
        return (float) $cost;
    }

    private function getItemQty(int $itemId, $warehouseId): float
    {
        $query = DB::table('item_warehouse')
            ->where('item_id', $itemId)
            ->where('invoice_type', 6)
            ->selectRaw('SUM(qty * conv_from) as total_qty');
        
        if ($warehouseId && $warehouseId != '-1') {
            $query->where('warehouse_id', $warehouseId);
        }
        
        $result = $query->first();
        return $result->total_qty ?? 0;
    }

    private function getSoQty(int $invId, int $itemId, $warehouseId): float
    {
        $query = DB::table('pos_invoice_detail as pd')
            ->where('pd.inv_id', $invId)
            ->where('pd.inv_item_id', $itemId)
            ->selectRaw('SUM(pd.inv_item_quantity) as qty');
        
        if ($warehouseId && $warehouseId != '-1') {
            $query->where('pd.warehouse_id', $warehouseId);
        }
        
        $result = $query->first();
        return $result->qty ?? 0;
    }

    private function getPoQty(int $invId, int $itemId, $warehouseId): float
    {
        $query = DB::table('po_invoice_detail as pd')
            ->where('pd.inv_id', $invId)
            ->where('pd.inv_item_id', $itemId)
            ->selectRaw('SUM(pd.inv_item_quantity) as qty');
        
        if ($warehouseId && $warehouseId != '-1') {
            $query->where('pd.warehouse_id', $warehouseId);
        }
        
        $result = $query->first();
        return $result->qty ?? 0;
    }

    private function getAdjustQty(int $adjId, int $itemId, $warehouseId): float
    {
        $query = DB::table('stock_adjust')
            ->where('adjust_id', $adjId)
            ->where('item_id', $itemId)
            ->select('qty');
        
        if ($warehouseId && $warehouseId != '-1') {
            $query->where('warehouse_id', $warehouseId);
        }
        
        $result = $query->first();
        return $result->qty ?? 0;
    }

    private function getPoCost(int $invId, int $itemId): float
    {
        $result = DB::table('po_invoice_detail')
            ->where('inv_id', $invId)
            ->where('inv_item_id', $itemId)
            ->value('inv_item_price');
        
        return $result ?? 0;
    }

    private function getItemDetail($rec): string
    {
        $typeMap = [
            'E' => 'Item Stock Entry',
            'S' => 'Sale Invoice',
            'P' => 'Bill',
            'A' => 'Inventory Adjust',
            'PO_RET' => 'Purchase return',
            'SALE_RET' => 'Sale return',
            'POS' => 'POS'
        ];

        return $typeMap[$rec->type] ?? $rec->type;
    }

    private function getNum($rec): string
    {
        $num = '';
        
        if (in_array($rec->type, ['P', 'PO_RET'])) {
            $num = $this->getPurchaseInvoiceNo($rec->inv_id);
        } elseif (in_array($rec->type, ['S', 'POS', 'POS_RET', 'SALE_RET'])) {
            $num = $this->getInvoiceNo(abs($rec->inv_id));
        }
        
        return (string) $num;
    }

    private function getPurchaseInvoiceNo(int $invId): string
    {
        $result = DB::table('po_invoice')
            ->where('invoice_id', $invId)
            ->value('invoice_no');
        
        return $result ?? '';
    }

    private function getInvoiceNo(int $invId): string
    {
        $result = DB::table('pos_invoice')
            ->where('invoice_id', $invId)
            ->value('invoice_no');
        
        return $result ?? '';
    }

    private function getPurchaseItems(int $itemId, array $data): float
    {
        $parts = explode('-', $data['end_date']);
        if (count($parts) === 3) {
            $endDate = $parts[2] . '-' . $parts[1] . '-' . $parts[0];
        } else {
            $endDate = $data['end_date'];
        }

        $result = DB::table('item_warehouse as iw')
            ->leftJoin('item as i', 'iw.item_id', '=', 'i.id')
            ->selectRaw('SUM(iw.qty * iw.conv_from) as qty')
            ->where('i.id', $itemId)
            ->where('iw.invoice_type', 4)
            ->whereRaw("DATE(iw.inv_date) <= ?", [$endDate])
            ->first();

        return $result->qty ?? 0;
    }

    private function getSaleItems(int $itemId, array $data): float
    {
        $parts = explode('-', $data['end_date']);
        if (count($parts) === 3) {
            $endDate = $parts[2] . '-' . $parts[1] . '-' . $parts[0];
        } else {
            $endDate = $data['end_date'];
        }

        $result = DB::table('item_warehouse as iw')
            ->leftJoin('item as i', 'iw.item_id', '=', 'i.id')
            ->selectRaw('SUM(-1 * iw.qty * iw.conv_from) as qty')
            ->where('i.id', $itemId)
            ->where('iw.invoice_type', 2)
            ->whereRaw("DATE(iw.inv_date) <= ?", [$endDate])
            ->first();

        return $result->qty ?? 0;
    }

    private function getAdjustItems(int $itemId, array $data): float
    {
        $parts = explode('-', $data['end_date']);
        if (count($parts) === 3) {
            $endDate = $parts[2] . '-' . $parts[1] . '-' . $parts[0];
        } else {
            $endDate = $data['end_date'];
        }

        $result = DB::table('item_warehouse')
            ->selectRaw('SUM(qty * conv_from) as qty')
            ->where('item_id', $itemId)
            ->where('invoice_type', 7)
            ->whereRaw("DATE(inv_date) <= ?", [$endDate])
            ->first();

        return $result->qty ?? 0;
    }

    private function getCustName(int $invId): string
    {
        $id = abs($invId);
        $result = DB::table('customer as c')
            ->leftJoin('pos_invoice as inv', 'c.cust_id', '=', 'inv.cust_id')
            ->where('inv.invoice_id', $id)
            ->value('c.cust_name');

        return $result ?? 'Unknown';
    }

    private function getVendName(int $invId): string
    {
        $result = DB::table('vendor as v')
            ->leftJoin('po_invoice as inv', 'v.vendor_id', '=', 'inv.vendor_id')
            ->where('inv.invoice_id', $invId)
            ->value('v.vendor_name');

        return $result ?? 'Unknown';
    }

    private function getOpenStockPrice(int $itemId, string $startDate, string $endDate): float
    {
        $startParts = explode('-', $startDate);
        $endParts = explode('-', $endDate);
        
        $start = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
        $end = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];

        $result = DB::table('account_journal')
            ->where('item_id', $itemId)
            ->where('type', 'E')
            ->whereRaw("DATE(entry_date) >= ?", [$start])
            ->whereRaw("DATE(entry_date) <= ?", [$end])
            ->value('journal_amount');

        return $result ?? 0;
    }

    private function getPriceByInvoice(int $invId, int $itemId): float
    {
        $result = DB::table('pos_invoice_detail')
            ->where('inv_id', abs($invId))
            ->where('inv_item_id', $itemId)
            ->value('item_purchase_price');

        return $result ?? 0;
    }

    private function getPriceByPOInvoice(int $itemId): array
    {
        $result = DB::table('po_invoice_detail')
            ->where('inv_item_id', $itemId)
            ->orderBy('inv_id', 'ASC')
            ->first();

        return [
            'inv_id' => $result->inv_id ?? 0,
            'inv_item_price' => $result->inv_item_price ?? 0,
            'conv_from' => $result->conv_from ?? 1
        ];
    }

    private function getPriceByPORetInvoice(int $itemId, int $invId): array
    {
        $result = DB::table('po_invoice_detail')
            ->where('inv_item_id', $itemId)
            ->where('inv_id', $invId)
            ->first();

        return [
            'inv_id' => $result->inv_id ?? 0,
            'inv_item_price' => $result->inv_item_price ?? 0,
            'conv_from' => $result->conv_from ?? 1
        ];
    }

    private function getAdjustStockPrice(int $itemId, string $invId, string $startDate, string $endDate): float
    {
        $startParts = explode('-', $startDate);
        $endParts = explode('-', $endDate);
        
        $start = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
        $end = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];

        $result = DB::table('account_journal')
            ->where('item_id', $itemId)
            ->where('type', 'A')
            ->where('inv_id', $invId)
            ->whereRaw("DATE(entry_date) >= ?", [$start])
            ->whereRaw("DATE(entry_date) <= ?", [$end])
            ->value('journal_amount');

        return $result ?? 0;
    }

    private function updateAvgCost(int $itemId, string $date): float
    {
        $records = DB::table('po_invoice_detail as pd')
            ->leftJoin('po_invoice as inv', 'pd.inv_id', '=', 'inv.invoice_id')
            ->where('pd.inv_item_id', $itemId)
            ->whereRaw("DATE(inv.invoice_date) <= ?", [$date])
            ->select('pd.inv_item_quantity as qty', 'pd.inv_item_price as price', 'inv.invoice_date as p_date', 'inv.invoice_id as inv_id')
            ->get();

        $item = DB::table('item')
            ->where('id', $itemId)
            ->select('quantity', 'avg_cost', 'normal_price')
            ->first();

        $rCount = $item->quantity ?? 0;
        $avgRate = $item->normal_price ?? 0;
        
        $adjustQty = DB::table('stock_adjust')
            ->where('item_id', $itemId)
            ->whereRaw("DATE(updated_date) <= ?", [$date])
            ->sum('qty') ?? 0;

        $purchaseCount = $rCount + $adjustQty;

        if (count($records) > 0) {
            foreach ($records as $record) {
                $sold = DB::table('pos_invoice_detail as pid')
                    ->leftJoin('pos_invoice as p', 'p.invoice_id', '=', 'pid.inv_id')
                    ->where('pid.inv_item_id', $itemId)
                    ->where('p.last_po_id', '<', $record->inv_id)
                    ->whereRaw("DATE(p.invoice_date) <= ?", [$date])
                    ->sum('pid.inv_item_quantity') ?? 0;

                $r = $purchaseCount - $sold;
                
                if (($r + $record->qty) > 0) {
                    $avgRate = ($r * $avgRate + $record->qty * $record->price) / ($r + $record->qty);
                }
                
                $purchaseCount += $record->qty;
            }
        } else {
            $avgRate = $item->avg_cost ?? $item->normal_price ?? 0;
        }

        return $avgRate;
    }
}