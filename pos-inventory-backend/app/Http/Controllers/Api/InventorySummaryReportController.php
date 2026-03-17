<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class InventorySummaryReportController extends Controller
{
    /**
     * Generate Inventory Summary Report
     * Supports 3 report types:
     * - 31: Inventory Summary (with percentages)
     * - 60: Inventory by Warehouse
     * - 37: Negative Inventory
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getInventorySummaryReport(Request $request): JsonResponse
    {
        $request->validate([
            'report_id' => 'required|string',
            'report_name' => 'required|string',
            'start_date' => 'nullable|string',
            'end_date' => 'required|string',
            'product_id' => 'nullable|string',
            'category_id' => 'nullable|string',
            'warehouse' => 'nullable|string',
            'vendor_id' => 'nullable|string',
            'below_zero_quantity' => 'nullable|string',
            'show_in_coton' => 'nullable|boolean',
            'print_category_report' => 'nullable|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => $postData['report_id'],
            'print_category_report' => $postData['print_category_report'] ?? '0',
            'report_name' => $postData['report_name'],
            'start_date' => $postData['start_date'] ?? '',
            'end_date' => $postData['end_date'],
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        $reportLines = $this->getWarehouseItemsQty($postData);
        
        // Initialize variables
        $category = '';
        $warehouses = '';
        $categoryQty = 0;
        $categoryAssetValue = 0;
        $categoryRetailValue = 0;
        $warehouseQty = 0;
        $warehouseAssetValue = 0;
        $warehouseRetailValue = 0;
        $totalQty = 0;
        $totalAssetValue = 0;
        $totalRetailValue = 0;
        $categoryTotalAssetValue = 0;
        $categoryTotalRetailValue = 0;
        $netTotalAsset = 0;
        $netTotalRetail = 0;
        
        $belowZero = $postData['below_zero_quantity'] ?? '0';

        foreach ($reportLines as $result) {
            $qty = $result->qty;
            ds($qty);

            // Handle category change (only for report type 31)
            if ($postData['report_id'] == '31' && $category != $result->category) {
                $below = ($belowZero == 0) ? ($categoryQty > 0) : ($categoryQty != 0);

                if ($below && $category != '') {
                    $report['records'][] = [
                        'cat_total' => 'Total ' . $category,
                        'cat_qty' => number_format($categoryQty, 2, '.', ''),
                        'cat_asset_value' => number_format($categoryAssetValue, 2, '.', ''),
                        'cat_retail_value' => number_format($categoryRetailValue, 2, '.', ''),
                        'cat_totalretail_value' => number_format($categoryTotalRetailValue, 1, '.', ''),
                        'cat_totalasset_value' => number_format($categoryTotalAssetValue, 1, '.', ''),
                        'is_type' => 'cat_total'
                    ];

                    $categoryQty = $categoryAssetValue = $categoryRetailValue = 0;
                    $categoryTotalRetailValue = $categoryTotalAssetValue = 0;
                }

                $category = $result->category;
                
                if ($postData['print_category_report'] == '0' && $below) {
                    $report['records'][] = [
                        'category_id' => $result->category_id,
                        'category_name' => $category,
                        'is_type' => 'category'
                    ];
                }
            }

            // Process different report types
            if ($postData['report_id'] == '31') {
                $below = ($belowZero == 0) ? ($qty > 0) : ($qty != 0);

                if ($below) {
                    // Handle warehouse change
                    if ($warehouses != $result->w_name) {
                        if ($warehouseQty != 0) {
                            $report['records'][] = [
                                'ware_total' => 'Total ' . $warehouses,
                                'ware_qty' => number_format($warehouseQty, 2, '.', ''),
                                'ware_asset_value' => number_format($warehouseAssetValue, 2, '.', ''),
                                'ware_retail_value' => number_format($warehouseRetailValue, 2, '.', ''),
                                'is_type' => 'ware_total'
                            ];

                            $warehouseQty = $warehouseAssetValue = $warehouseRetailValue = 0;
                        }

                        $warehouses = $result->w_name;
                        $report['records'][] = [
                            'warehouse_name' => $warehouses,
                            'is_type' => 'warehouse'
                        ];
                    }

                    // Calculate conv_qty
                    $convQty = $qty;
                    if ($postData['show_in_coton'] ?? false) {
                        $convFrom = $this->getLastConvFrom($result->id);
                        $convQty = ($convFrom == 0) ? $qty : $qty / $convFrom;
                    }

                    // Calculate values
                    $fixAssetValue = $result->avg_cost * $qty;
                    $fixSaleValue = $result->sale_price * $qty;

                    // Calculate percentages
                    $totalAsset = 0;
                    $totalRetail = 0;
                    if ($qty > 0) {
                        $totalAssetRetail = $this->getTotalAssetRetailValue();
                        $totalRetail = ($totalAssetRetail['sprice'] > 0) 
                            ? ($fixSaleValue / $totalAssetRetail['sprice'] * 100) 
                            : 0;
                        $totalAsset = ($totalAssetRetail['cost'] > 0) 
                            ? ($fixAssetValue / $totalAssetRetail['cost'] * 100) 
                            : 0;
                    }

                    $report['records'][] = [
                        'item_id' => $result->id,
                        'item_name' => $result->item_name,
                        'item_barcode' => $result->item_code,
                        'item_qty' => number_format($convQty, 2, '.', ''),
                        'item_avg_cost' => number_format($result->avg_cost, 2, '.', ''),
                        'item_sale_price' => number_format($result->sale_price, 2, '.', ''),
                        'item_asset_value' => number_format($fixAssetValue, 2, '.', ''),
                        'item_percent_asset_value' => number_format($totalAsset, 1, '.', ''),
                        'item_retail_value' => number_format($fixSaleValue, 2, '.', ''),
                        'item_percent_retail_value' => number_format($totalRetail, 1, '.', ''),
                        'is_type' => 'entry'
                    ];

                    $categoryQty += $convQty;
                    $categoryAssetValue += ($result->avg_cost * $qty);
                    $categoryRetailValue += ($result->sale_price * $qty);
                    $categoryTotalAssetValue += $totalAsset;
                    $categoryTotalRetailValue += $totalRetail;

                    $warehouseQty += $convQty;
                    $warehouseAssetValue += ($result->avg_cost * $qty);
                    $warehouseRetailValue += ($result->sale_price * $qty);

                    $totalQty += $convQty;
                    $totalAssetValue += ($result->avg_cost * $qty);
                    $totalRetailValue += ($result->sale_price * $qty);
                    $netTotalAsset += $totalAsset;
                    $netTotalRetail += $totalRetail;
                }
            } elseif ($postData['report_id'] == '60') {
                $below = ($belowZero == 0) ? ($qty > 0) : ($qty != 0);

                if ($below) {
                    // Handle warehouse change
                    if ($warehouses != $result->w_name) {
                        if ($warehouseQty != 0) {
                            $report['records'][] = [
                                'ware_total' => 'Total ' . $warehouses,
                                'ware_qty' => number_format($warehouseQty, 2, '.', ''),
                                'ware_asset_value' => number_format($warehouseAssetValue, 2, '.', ''),
                                'ware_retail_value' => number_format($warehouseRetailValue, 2, '.', ''),
                                'is_type' => 'ware_total'
                            ];

                            $warehouseQty = $warehouseAssetValue = $warehouseRetailValue = 0;
                        }

                        $warehouses = $result->w_name;
                        $report['records'][] = [
                            'warehouse_name' => $warehouses,
                            'is_type' => 'warehouse'
                        ];
                    }

                    // Calculate conv_qty
                    $convQty = $qty;
                    if ($postData['show_in_coton'] ?? false) {
                        $convFrom = $this->getLastConvFrom($result->id);
                        $convQty = ($convFrom == 0) ? $qty : $qty / $convFrom;
                    }

                    $report['records'][] = [
                        'item_id' => $result->id,
                        'item_name' => $result->item_name,
                        'warehouse' => $result->w_name,
                        'item_barcode' => $result->item_code,
                        'item_qty' => number_format($convQty, 2, '.', ''),
                        'item_avg_cost' => number_format($result->avg_cost, 2, '.', ''),
                        'item_sale_price' => number_format($result->sale_price, 2, '.', ''),
                        'item_asset_value' => number_format($result->avg_cost * $qty, 2, '.', ''),
                        'item_retail_value' => number_format($result->sale_price * $qty, 2, '.', ''),
                        'is_type' => 'entry'
                    ];

                    $categoryQty += $convQty;
                    $categoryAssetValue += ($result->avg_cost * $qty);
                    $categoryRetailValue += ($result->sale_price * $qty);

                    $warehouseQty += $convQty;
                    $warehouseAssetValue += ($result->avg_cost * $qty);
                    $warehouseRetailValue += ($result->sale_price * $qty);

                    $totalQty += $convQty;
                    $totalAssetValue += ($result->avg_cost * $qty);
                    $totalRetailValue += ($result->sale_price * $qty);
                }
            } elseif ($postData['report_id'] == '37') {
                // Negative inventory report - only show items with qty < 0
                if ($qty < 0) {
                    // Handle warehouse change
                    if ($warehouses != $result->w_name) {
                        if ($warehouseQty != 0) {
                            $report['records'][] = [
                                'ware_total' => 'Total ' . $warehouses,
                                'ware_qty' => number_format($warehouseQty, 2, '.', ''),
                                'ware_asset_value' => number_format($warehouseAssetValue, 2, '.', ''),
                                'ware_retail_value' => number_format($warehouseRetailValue, 2, '.', ''),
                                'is_type' => 'ware_total'
                            ];

                            $warehouseQty = $warehouseAssetValue = $warehouseRetailValue = 0;
                        }

                        $warehouses = $result->w_name;
                        $report['records'][] = [
                            'warehouse_name' => $warehouses,
                            'is_type' => 'warehouse'
                        ];
                    }

                    $report['records'][] = [
                        'item_id' => $result->id,
                        'item_name' => $result->item_name,
                        'warehouse' => $result->w_name,
                        'item_barcode' => $result->item_code,
                        'item_qty' => number_format($qty, 2, '.', ''),
                        'item_avg_cost' => number_format($result->avg_cost, 2, '.', ''),
                        'item_sale_price' => number_format($result->sale_price, 2, '.', ''),
                        'item_asset_value' => number_format($result->avg_cost * $qty, 2, '.', ''),
                        'item_retail_value' => number_format($result->sale_price * $qty, 2, '.', ''),
                        'is_type' => 'entry'
                    ];

                    $categoryQty += $qty;
                    $categoryAssetValue += ($result->avg_cost * $qty);
                    $categoryRetailValue += ($result->sale_price * $qty);

                    $warehouseQty += $qty;
                    $warehouseAssetValue += ($result->avg_cost * $qty);
                    $warehouseRetailValue += ($result->sale_price * $qty);

                    $totalQty += $qty;
                    $totalAssetValue += ($result->avg_cost * $qty);
                    $totalRetailValue += ($result->sale_price * $qty);
                }
            }
        }

        // Add final category total (only for report 31)
        if ($postData['report_id'] == '31' && $categoryQty > 0) {
            $report['records'][] = [
                'cat_total' => 'Total ' . $category,
                'cat_qty' => number_format($categoryQty, 2, '.', ''),
                'cat_asset_value' => number_format($categoryAssetValue, 2, '.', ''),
                'cat_retail_value' => number_format($categoryRetailValue, 2, '.', ''),
                'cat_totalretail_value' => number_format($categoryTotalRetailValue, 1, '.', ''),
                'cat_totalasset_value' => number_format($categoryTotalAssetValue, 1, '.', ''),
                'is_type' => 'cat_total'
            ];
        }

        // Add final warehouse total
        if ($postData['report_id'] == '31' && $warehouseQty > 0) {
            $report['records'][] = [
                'ware_total' => 'Total ' . $warehouses,
                'ware_qty' => number_format($warehouseQty, 2, '.', ''),
                'ware_asset_value' => number_format($warehouseAssetValue, 2, '.', ''),
                'ware_retail_value' => number_format($warehouseRetailValue, 2, '.', ''),
                'is_type' => 'ware_total'
            ];
        }

        if ($postData['report_id'] == '60' && $warehouseQty > 0) {
            $report['records'][] = [
                'ware_total' => 'Total ' . $warehouses,
                'ware_qty' => number_format($warehouseQty, 2, '.', ''),
                'ware_asset_value' => number_format($warehouseAssetValue, 2, '.', ''),
                'ware_retail_value' => number_format($warehouseRetailValue, 2, '.', ''),
                'is_type' => 'ware_total'
            ];
        }

        if ($postData['report_id'] == '37' && $warehouseQty < 0) {
            $report['records'][] = [
                'ware_total' => 'Total ' . $warehouses,
                'ware_qty' => number_format($warehouseQty, 2, '.', ''),
                'ware_asset_value' => number_format($warehouseAssetValue, 2, '.', ''),
                'ware_retail_value' => number_format($warehouseRetailValue, 2, '.', ''),
                'is_type' => 'ware_total'
            ];
        }

        // Add grand total
        $report['records'][] = [
            'total' => 'Total',
            'total_qty' => number_format($totalQty, 2, '.', ''),
            'total_asset_value' => number_format($totalAssetValue, 2, '.', ''),
            'total_retail_value' => number_format($totalRetailValue, 2, '.', ''),
            'net_total_asset' => number_format($netTotalAsset, 1, '.', ''),
            'net_total_retail' => number_format($netTotalRetail, 1, '.', ''),
            'is_type' => 'total'
        ];

        // Add category totals for summary view (only for report 31)
        if ($postData['report_id'] == '31' && $postData['print_category_report'] == '1') {
            $report['category_total_assets'] = number_format($totalAssetValue, 2, '.', '');
            $report['category_total_retail'] = number_format($totalRetailValue, 2, '.', '');
        }

        return response()->json($report);
    }

    /**
     * Get warehouse items with quantities
     */
    private function getWarehouseItemsQty(array $data)
    {
        $dateRange = '';
        $searchCategory = '';
        $searchProduct = '';
        $wareId = '';

        // Date filter
        if (isset($data['end_date']) && !empty($data['end_date'])) {
            $endDate = $data['end_date'];
            $parts = explode('-', $endDate);
            if (count($parts) === 3) {
                $endDate = $parts[2] . '-' . $parts[1] . '-' . $parts[0];
            }
            $dateRange = " AND inv_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        // Category filter
        if (!empty($data['category_id'])) {
            $searchCategory = " AND i.category_id IN ({$data['category_id']})";
        }

        // Product filter
        if (isset($data['product_id']) && !empty($data['product_id'])) {
            $searchProduct = " AND item_id = '{$data['product_id']}'";
        }

        // Warehouse filter
        if (isset($data['warehouse']) && $data['warehouse'] != '-1') {
            $wareId = " AND iw.warehouse_id = '{$data['warehouse']}'";
        } else {
            $wareId = " AND iw.warehouse_id != ''";
        }

        $sql = "SELECT 
                wh.warehouse_name AS w_name,
                SUM(iw.qty * iw.conv_from) AS qty,
                i.item_name AS item_name,
                iw.item_id AS id,
                c.name AS category,
                c.id AS category_id,
                i.item_code AS item_code,
                i.avg_cost AS avg_cost,
                i.sale_price AS sale_price
            FROM item_warehouse iw
            LEFT JOIN item i ON (iw.item_id = i.id)
            LEFT JOIN category c ON (c.id = i.category_id)
            LEFT JOIN warehouses wh ON (wh.warehouse_id = iw.warehouse_id)
            WHERE i.item_status = '1' 
                AND i.type_id != '3' 
                {$wareId} 
                {$searchCategory} 
                {$searchProduct} 
                {$dateRange}";
       
        // Add appropriate GROUP BY based on warehouse selection
        if (isset($data['warehouse']) && $data['warehouse'] != '-1') {
            // Single warehouse: group by item only
            $sql .= " GROUP BY iw.item_id, wh.warehouse_name, i.item_name, c.name, c.id, i.item_code, i.avg_cost, i.sale_price
                     ORDER BY c.id DESC, i.item_name ASC";
        } else {
            // All warehouses: group by warehouse and item
            $sql .= " GROUP BY iw.warehouse_id, iw.item_id, wh.warehouse_name, i.item_name, c.name, c.id, i.item_code, i.avg_cost, i.sale_price
                     ORDER BY iw.warehouse_id, c.id DESC, i.item_name ASC";
        }

         ds($sql);
        return collect(DB::select($sql));
    }

    /**
     * Get last conversion factor for item
     */
    private function getLastConvFrom(int $itemId): float
    {
        $result = DB::table('unit_mapping')
            ->selectRaw('MAX(conv_from) AS conv_from')
            ->where('item_id', $itemId)
            ->first();

        return $result->conv_from ?? 0;
    }

    /**
     * Get total asset and retail values for percentage calculation
     */
    private function getTotalAssetRetailValue(): array
    {
        $result = DB::table('item_warehouse as w')
            ->join('item as i', 'i.id', '=', 'w.item_id')
            ->selectRaw('
                SUM((w.qty * w.conv_from) * i.sale_price) AS sprice,
                SUM((w.qty * w.conv_from) * i.avg_cost) AS cost
            ')
            ->first();

        return [
            'sprice' => $result->sprice ?? 0,
            'cost' => $result->cost ?? 0
        ];
    }
}