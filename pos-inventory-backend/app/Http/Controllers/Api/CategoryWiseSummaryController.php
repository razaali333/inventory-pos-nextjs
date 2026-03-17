<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class CategoryWiseSummaryController extends Controller
{
    /**
     * Generate Category Wise Sale Report Summary
     * Report ID: 29
     * Shows summarized sales data grouped by category with percentages
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getCatWiseSummaryReport(Request $request): JsonResponse
    {
        $request->validate([
            'report_id' => 'required|string',
            'report_name' => 'required|string',
            'start_date' => 'required|string',
            'end_date' => 'required|string',
            'category_id' => 'nullable|string',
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

        $reportLines = $this->saleReportCatWise($postData);
        
        $category = "";
        $catSale = $catCost = $catRevenue = $totalRevenue = $catQty = 0;
        $totalSale = $totalCost = $totalQty = 0;
        $_discount = 0;

        foreach ($reportLines as $result) {
            
            // Calculate revenue: (sale - discount) - cost
            $netSale = floatval($result->sale) - floatval($result->discount);
            $revenue = $netSale - floatval($result->item_cost);

            // Add category total (this will be the only record type since we group by category)
            $report['records'][] = [
                'cat_name' => 'Total ' . $result->category,
                'cat_qty' => number_format($result->s_qty, 2, '.', ''),
                'cat_sale' => number_format($netSale, 2, '.', ''),
                'cat_cost' => number_format($result->item_cost, 2, '.', ''),
                'cat_revenue' => number_format($revenue, 2, '.', ''),
                'is_type' => 'cat_total'
            ];

            $catQty += floatval($result->s_qty);
            $catSale = $netSale;
            $catCost = floatval($result->item_cost);
            $catRevenue = $revenue;

            $totalSale += $catSale;
            $totalCost += floatval($result->item_cost);
            $totalQty += floatval($result->s_qty);
            $totalRevenue += $revenue;
            
            $category = $result->category;
        }

        // Get invoice discount
        $_discount = $this->totalDiscount($postData);

        // Add net total
        $report['records'][] = [
            'total_sales' => 'Net Total',
            'total_qty' => number_format($totalQty, 2, '.', ''),
            'total_sale' => number_format($totalSale - $_discount, 2, '.', ''),
            'total_cost' => number_format($totalCost, 2, '.', ''),
            'total_revenue' => number_format($totalRevenue, 2, '.', ''),
            'is_type' => 'net_total'
        ];

        // Add totals for percentage calculations
        $report['qty_per'] = number_format($totalQty, 2, '.', '');
        $report['sale_per'] = number_format($totalSale - $_discount, 2, '.', '');
        $report['revenue_per'] = number_format($totalRevenue, 2, '.', '');

        return response()->json($report);
    }

    /**
     * Get category-wise sale data
     */
    private function saleReportCatWise(array $data)
    {
        $dateRange = "";
        $searchCategory = "";

        // Date range filter
        if (isset($data['start_date']) && isset($data['end_date']) &&
            !empty($data['start_date']) && !empty($data['end_date'])) {
            
            $startParts = explode('-', $data['start_date']);
            $endParts = explode('-', $data['end_date']);
            
            $startDate = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
            $endDate = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];
            
            $dateRange = "AND inv.invoice_date >= '{$startDate}' AND inv.invoice_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        // Category filter
        if (isset($data['category_id']) && !empty($data['category_id'])) {
            $searchCategory = " AND i.category_id IN ({$data['category_id']})";
        }

        $sql = "SELECT 
                    c.name AS category,
                    c.parent_id as main_id,
                    SUM(pd.inv_item_price * pd.item_quantity) AS sale,
                    SUM((pd.inv_item_price * (pd.inv_item_discount/100)) * pd.item_quantity) AS discount,
                    SUM(pd.inv_item_subTotal) AS sales,
                    SUM(pd.item_purchase_price * pd.item_quantity) as item_cost,
                    SUM(pd.inv_item_quantity) AS s_qty
                FROM pos_invoice_detail AS pd
                LEFT JOIN pos_invoice inv ON (pd.inv_id = inv.invoice_id)
                LEFT JOIN item i ON (pd.inv_item_id = i.id)
                LEFT JOIN category c ON (c.id = i.category_id)
                WHERE inv.invoice_status >= '2' 
                    AND inv.sale_return = '0' 
                    {$searchCategory} 
                    {$dateRange}
                GROUP BY i.category_id, c.name, c.parent_id
                ORDER BY i.category_id";

        return collect(DB::select($sql));
    }

    /**
     * Get total invoice discount
     */
    private function totalDiscount(array $data)
    {
        $dateRange = "";
        $_dis = 0;

        if (!empty($data['category_id'])) {
            return 0;
        }

        if (isset($data['start_date']) && isset($data['end_date']) &&
            !empty($data['start_date']) && !empty($data['end_date'])) {
            
            $startParts = explode('-', $data['start_date']);
            $endParts = explode('-', $data['end_date']);
            
            $startDate = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
            $endDate = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];
            
            $dateRange = "AND invoice_date >= '{$startDate}' AND invoice_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        $sql = "SELECT SUM(discount_invoice) AS _discount
                FROM pos_invoice
                WHERE invoice_status >= '2' 
                    AND sale_return = '0' 
                    {$dateRange}
                    AND discount_invoice != 0";

        $result = DB::select($sql);
        
        return !empty($result) && $result[0]->_discount !== null ? $result[0]->_discount : 0;
    }
}