<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class SalesByRepController extends Controller
{
    /**
     * Generate Sales by Sale Rep Report
     * Report ID: 2
     * Shows sales grouped by sales representatives with category and item breakdowns
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getRepReport(Request $request): JsonResponse
    {
        $request->validate([
            'report_id' => 'required|string',
            'report_name' => 'required|string',
            'start_date' => 'required|string',
            'end_date' => 'required|string',
            'category_id' => 'nullable|string',
            'product_id' => 'nullable|string',
            'rep_id' => 'nullable|string',
            'show_invoice_detail' => 'nullable|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => $postData['report_id'],
            'report_name' => $postData['report_name'],
            'start_date' => $postData['start_date'],
            'end_date' => $postData['end_date'],
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        // Get all sales data in one optimized query
        $salesData = $this->getSalesDataOptimized($postData);
        
        $totalQty = $totalAmount = 0;
        $currentRep = null;
        $currentCategory = null;
        $categoryQty = $categoryAmount = 0;

        foreach ($salesData as $item) {
            
            // Check if sales rep changed
            if ($currentRep !== $item->rep_id) {
                
                // Add previous category total if exists
                if ($currentCategory && $categoryAmount > 0) {
                    $report['records'][] = [
                        'cat_name' => 'Total ' . $currentCategory,
                        'cat_qty' => $categoryQty,
                        'cat_amount' => number_format($categoryAmount, 2, '.', ''),
                        'is_type' => 'cat_name'
                    ];
                }
                
                $currentRep = $item->rep_id;
                $currentCategory = null;
                $categoryQty = $categoryAmount = 0;
            }

            // Check if category changed
            if ($currentCategory !== $item->cat_name) {
                
                // Add previous category total if exists
                if ($currentCategory && $categoryAmount > 0) {
                    $report['records'][] = [
                        'cat_name' => 'Total ' . $currentCategory,
                        'cat_qty' => $categoryQty,
                        'cat_amount' => number_format($categoryAmount, 2, '.', ''),
                        'is_type' => 'cat_name'
                    ];
                    $categoryQty = $categoryAmount = 0;
                }
                
                $currentCategory = $item->cat_name;
            }

            // Calculate unit conversions
            $itemUnit1 = $item->unit_1 > 0 ? number_format($item->qty / $item->unit_1, 2, '.', '') : '---';
            $itemUnit2 = $item->unit_2 > 0 ? number_format($item->qty / $item->unit_2, 2, '.', '') : '---';
            $itemUnit3 = $item->unit_3 > 0 ? number_format($item->qty / $item->unit_3, 2, '.', '') : '---';
            
            $itemAmount = floatval($item->sale) - floatval($item->discount);

            // Add item record
            $report['records'][] = [
                'item_name' => $item->item_name,
                'item_qty' => $item->qty,
                'item_unit_1' => $itemUnit1,
                'item_unit_2' => $itemUnit2,
                'item_unit_3' => $itemUnit3,
                'item_amount' => number_format($itemAmount, 2, '.', ''),
                'is_type' => 'item_name'
            ];

            // Accumulate totals
            $categoryQty += floatval($item->qty);
            $categoryAmount += $itemAmount;
            $totalQty += floatval($item->qty);
            $totalAmount += $itemAmount;
        }

        // Add final category total
        if ($currentCategory && $categoryAmount > 0) {
            $report['records'][] = [
                'cat_name' => 'Total ' . $currentCategory,
                'cat_qty' => $categoryQty,
                'cat_amount' => number_format($categoryAmount, 2, '.', ''),
                'is_type' => 'cat_name'
            ];
        }

        // Add rep total
        if ($currentRep) {
            $repData = $salesData->where('rep_id', $currentRep)->first();
            if ($repData) {
                $report['records'][] = [
                    'rep_name' => 'Total ' . $repData->rep_name,
                    'rep_qty' => $totalQty,
                    'rep_amount' => number_format($totalAmount, 2, '.', ''),
                    'is_type' => 'rep_name'
                ];
            }
        }

        // Add grand total
        $report['records'][] = [
            'total_name' => 'Total',
            'total_qty' => $totalQty,
            'total_amount' => number_format($totalAmount, 2, '.', ''),
            'is_type' => 'total'
        ];

        return response()->json($report);
    }

    /**
     * Get optimized sales data with all necessary information in one query
     */
    private function getSalesDataOptimized(array $data)
    {
        $dateRange = "";
        $repFilter = "";
        $categoryFilter = "";
        $productFilter = "";

        // Date range filter
        if (isset($data['start_date']) && isset($data['end_date']) &&
            !empty($data['start_date']) && !empty($data['end_date'])) {
            
            $startParts = explode('-', $data['start_date']);
            $endParts = explode('-', $data['end_date']);
            
            $startDate = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
            $endDate = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];
            
            $dateRange = "AND inv.invoice_date >= '{$startDate}' AND inv.invoice_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        // Sales rep filter
        if (isset($data['rep_id']) && $data['rep_id'] != '-1') {
            $repFilter = " AND inv.salesrep_id = '{$data['rep_id']}'";
        }

        // Category filter
        if (isset($data['category_id']) && !empty($data['category_id'])) {
            $categoryFilter = " AND i.category_id = '{$data['category_id']}'";
        }

        // Product filter
        if (isset($data['product_id']) && !empty($data['product_id'])) {
            $productFilter = " AND pd.inv_item_id = '{$data['product_id']}'";
        }

        $sql = "SELECT 
                    rep.id as rep_id,
                    rep.salesrep_name AS rep_name,
                    c.name as cat_name,
                    c.id as cat_id,
                    i.id as item_id,
                    i.item_name,
                    SUM(pd.inv_item_quantity) AS qty,
                    SUM(pd.inv_item_price * pd.item_quantity) AS sale,
                    SUM((pd.inv_item_price * (pd.inv_item_discount/100)) * pd.item_quantity) AS discount,
                    COALESCE((SELECT conv_from FROM unit_mapping WHERE item_id = i.id AND uom_id = 0 LIMIT 1), 0) as unit_1,
                    COALESCE((SELECT conv_from FROM unit_mapping WHERE item_id = i.id AND uom_id = 1 LIMIT 1), 0) as unit_2,
                    COALESCE((SELECT conv_from FROM unit_mapping WHERE item_id = i.id AND uom_id = 2 LIMIT 1), 0) as unit_3
                FROM pos_invoice AS inv
                LEFT JOIN salesrep rep ON (rep.id = inv.salesrep_id)
                LEFT JOIN pos_invoice_detail pd ON (pd.inv_id = inv.invoice_id)
                LEFT JOIN item i ON (pd.inv_item_id = i.id)
                LEFT JOIN category c ON (i.category_id = c.id)
                WHERE inv.invoice_status >= '2' 
                    {$dateRange}
                    {$repFilter}
                    {$categoryFilter}
                    {$productFilter}
                GROUP BY rep.id, rep.salesrep_name, c.id, c.name, i.id, i.item_name
                ORDER BY rep.salesrep_name, c.name, i.item_name";

        return collect(DB::select($sql));
    }
}