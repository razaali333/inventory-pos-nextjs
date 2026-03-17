<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class LowStockReportController extends Controller
{
    /**
     * Generate Low Stock Report
     * Report ID: 36
     * Shows items that are at or below their reorder point
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getLowStockReport(Request $request): JsonResponse
    {
        $request->validate([
            'report_name' => 'required|string',
            'product_id' => 'nullable|string',
            'category_id' => 'nullable|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => '36',
            'report_name' => $postData['report_name'],
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        $reportLines = $this->getInventoryItemsLowStock($postData);
        
        $category = '';
        $warehouses = '';
        $categoryQty = 0;
        $categoryAssetValue = 0;
        $categoryRetailValue = 0;
        $totalQty = 0;
        $totalAssetValue = 0;
        $totalRetailValue = 0;

        foreach ($reportLines as $result) {
            $qty = $result->qty;
            
            // Only include items at or below reorder point
            if ($qty <= $result->reorder_point) {
                
                // Check if warehouse changed
                if ($warehouses != $result->warehouse_name) {
                    $warehouses = $result->warehouse_name;
                    $report['records'][] = [
                        'warehouse_name' => $warehouses,
                        'is_type' => 'warehouse'
                    ];
                }

                // Check if category changed
                if ($category != $result->category) {
                    $category = $result->category;
                    $report['records'][] = [
                        'category_name' => $category,
                        'is_type' => 'category'
                    ];
                }

                // Add product record
                $report['records'][] = [
                    'item_id' => $result->id,
                    'item_name' => $result->item_name,
                    'item_reorder_value' => number_format($result->reorder_point, 2, '.', ''),
                    'item_qty' => number_format($qty, 2, '.', ''),
                    'item_category' => $result->category,
                    'is_type' => 'product'
                ];

                $categoryQty += $qty;
                $categoryAssetValue += ($result->avg_cost * $qty);
                $categoryRetailValue += ($result->sale_price * $qty);

                $totalQty += $qty;
                $totalAssetValue += ($result->avg_cost * $qty);
                $totalRetailValue += ($result->sale_price * $qty);
            }
        }

        return response()->json($report);
    }

    /**
     * Get inventory items that are low in stock (at or below reorder point)
     */
    private function getInventoryItemsLowStock(array $data)
    {
        $searchCategory = '';
        $searchProduct = '';

        if (isset($data['category_id']) && $data['category_id'] != '0' && !empty($data['category_id'])) {
            $searchCategory = " AND i.category_id = '{$data['category_id']}'";
        }

        if (isset($data['product_id']) && !empty($data['product_id'])) {
            $searchProduct = " AND i.id = '{$data['product_id']}'";
        }

        $sql = "SELECT 
                    SUM(iw.qty * iw.conv_from) AS qty,
                    iw.warehouse_id AS ware,
                    i.item_name,
                    c.name as category,
                    c.id as cat_id,
                    w.warehouse_name,
                    i.reorder_point,
                    i.sale_price,
                    i.avg_cost,
                    i.id
                FROM item_warehouse iw
                LEFT JOIN item i ON (i.id = iw.item_id)
                LEFT JOIN category c ON (c.id = i.category_id)
                LEFT JOIN warehouses w ON (w.warehouse_id = iw.warehouse_id)
                WHERE i.item_status = '1' {$searchCategory} {$searchProduct}
                GROUP BY i.category_id, i.id, iw.warehouse_id, i.item_name, c.name, c.id, w.warehouse_name, i.reorder_point, i.sale_price, i.avg_cost
                ORDER BY w.warehouse_name, c.name, i.item_name";

        return collect(DB::select($sql));
    }
}