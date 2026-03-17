<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class ItemListReportController extends Controller
{
    /**
     * Generate Item List Report
     * Report ID: 35
     * Shows all items with their pricing information grouped by category
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getItemList(Request $request): JsonResponse
    {
        $request->validate([
            'report_id' => 'required|string',
            'report_name' => 'required|string',
            'end_date' => 'required|string',
            'product_id' => 'nullable|string',
            'category_id' => 'nullable|string',
            'product_search' => 'nullable|string',
            'show_price' => 'nullable|string',
            'print_category_report' => 'nullable|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => $postData['report_id'],
            'end_date' => $postData['end_date'],
            'print_category_report' => $postData['print_category_report'],
            'report_name' => $postData['report_name'],
            'show_price' => $postData['show_price'],
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        $category = '';
        $reportLines = $this->getItemListData($postData);

        foreach ($reportLines as $result) {
            // Parse unit prices
            $unit = !empty($result->item_unit_id) ? explode(',', $result->item_unit_id) : [];
            $price = !empty($result->item_sale_price) ? explode(',', $result->item_sale_price) : [];
            
            $price0 = isset($price[0]) ? $price[0] : 0;
            $price1 = isset($price[1]) ? $price[1] : 0;
            $price2 = isset($price[2]) ? $price[2] : 0;
            $price3 = isset($price[3]) ? $price[3] : 0;

            // Add category header if changed
            if ($category != $result->category) {
                $category = $result->category;
                $report['records'][] = [
                    'category_name' => $category,
                    'is_type' => 'category'
                ];
            }

            // Add product record
            $report['records'][] = [
                'product_name' => $result->item_name,
                'category' => $result->category,
                'purchase_price' => number_format($result->normal_price, 2, '.', ''),
                'avg_cost' => number_format($result->avg_cost, 2, '.', ''),
                'sale_price' => number_format($result->sale_price, 2, '.', ''),
                'unit0_price' => number_format($price0, 2, '.', ''),
                'unit1_price' => number_format($price1, 2, '.', ''),
                'unit2_price' => number_format($price2, 2, '.', ''),
                'unit3_price' => number_format($price3, 2, '.', ''),
                'is_type' => 'product'
            ];
        }

        return response()->json($report);
    }

    /**
     * Get item list data with filters
     */
    private function getItemListData(array $data)
    {
        $searchProduct = '';
        $searchProductKeyword = '';
        $searchCategory = '';

        // Product ID filter
        if (!empty($data['product_id'])) {
            $searchProduct = " AND i.id = '{$data['product_id']}'";
        }

        // Category filter
        if (!empty($data['category_id'])) {
            $searchCategory = " AND i.category_id = '{$data['category_id']}'";
        }

        // Product search keyword
        if (!empty($data['product_search'])) {
            $searchProductKeyword = " AND i.item_name LIKE '%{$data['product_search']}%'";
        }

        $sql = "SELECT 
                    i.id,
                    i.item_name,
                    i.item_code,
                    i.category_id,
                    i.normal_price,
                    i.avg_cost,
                    i.sale_price,
                    i.item_status,
                    i.reorder_point,
                    i.quantity,
                    c.name AS category, 
                    GROUP_CONCAT(unit.sale_price ORDER BY unit.unit_id ASC) AS item_sale_price, 
                    GROUP_CONCAT(unit.unit_id ORDER BY unit.unit_id ASC) AS item_unit_id 
                FROM item i 
                LEFT JOIN category c ON (i.category_id = c.id) 
                LEFT JOIN unit_mapping unit ON (i.id = unit.item_id) 
                WHERE i.item_status = '1' {$searchProductKeyword} {$searchProduct} {$searchCategory}
                GROUP BY 
                    i.id, 
                    i.item_name, 
                    i.item_code,
                    i.category_id, 
                    i.normal_price, 
                    i.avg_cost, 
                    i.sale_price, 
                    i.item_status,
                    i.reorder_point,
                    i.quantity,
                    c.name
                ORDER BY c.name, i.item_name";

        return collect(DB::select($sql));
    }
}