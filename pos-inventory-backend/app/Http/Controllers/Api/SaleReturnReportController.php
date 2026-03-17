<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class SaleReturnReportController extends Controller
{
    /**
     * Generate Sale Return Report
     * Report ID: 27
     * Shows all returned sales with negative values for losses
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getSaleReturnReport(Request $request): JsonResponse
    {
        error_reporting(0);
        
        $request->validate([
            'report_id' => 'required|string',
            'report_name' => 'required|string',
            'start_date' => 'required|string',
            'end_date' => 'required|string',
            'print_category_report' => 'nullable|string',
            'category_id' => 'nullable|string',
            'product_id' => 'nullable|string',
            'show_in_coton' => 'nullable|boolean',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => $postData['report_id'],
            'report_name' => $postData['report_name'],
            'start_date' => $postData['start_date'],
            'end_date' => $postData['end_date'],
            'print_category_report' => $postData['print_category_report'] ?? '0',
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        $reportLines = $this->saleReturnReport($postData);
        
        $category = "";
        $category1 = "";
        $categoryQty = $categorySale = $categoryDiscount = $categorySales = $categoryCost = $categoryRevenue = 0;
        $totalQty = $totalSale = $totalDiscount = $totalSales = $totalCost = $totalRevenue = 0;
        $qty = $sQty = $sale = $discount = $sales = $cost = $revenue = 0;
        $no = 1;
        $convqty = 0;

        foreach ($reportLines as $result) {
            
            // Check if category changed
            if ($category != $result->category) {
                if ($categorySales != 0) {
                    $report['records'][] = [
                        'cat_total' => 'Total ' . $category,
                        'category_qty' => number_format($categoryQty, 2, '.', ''),
                        'category_sale' => number_format($categorySale, 2, '.', ''),
                        'category_discount' => number_format($categoryDiscount, 2, '.', ''),
                        'category_sales' => number_format($categorySales, 2, '.', ''),
                        'category_cost' => number_format($categoryCost, 2, '.', ''),
                        'category_revenue' => number_format($categoryRevenue, 2, '.', ''),
                        'is_type' => 'cat_total'
                    ];

                    $categoryQty = $categorySale = $categoryDiscount = $categorySales = $categoryCost = $categoryRevenue = 0;
                }
                $category = $result->category;
            }

            // Category header
            if ($category1 != $result->category) {
                $category1 = $result->category;
                $report['records'][] = [
                    'category_name' => $category1,
                    'is_type' => 'category'
                ];
            }

            // Calculate values (note: returns are negative)
            $qty = floatval($result->qty);
            $sQty = -1 * floatval($result->s_qty);
            $sale = -1 * floatval($result->sale);
            $discount = floatval($result->discount);
            $sales = (-1 * floatval($result->sale)) + $discount;
            $cost = $sQty != 0 ? (-1 * floatval($result->item_cost)) / $sQty : 0;
            $cost1 = $cost * $sQty;
            $revenue = $sales - $cost1;
            $margin = $sales - $cost1;

            // Calculate percentage
            if ($cost1 > 0) {
                if ($sales > 0) {
                    $per = ($margin / $sales) * 100;
                } else {
                    $per = ($margin / 1) * 100;
                }
            } else {
                $per = ($margin / 1) * 100;
            }

            if ($sQty !== 0) {
                // Handle unit conversion
                if (isset($postData['show_in_coton']) && $postData['show_in_coton'] == true) {
                    $convfrom = $this->getLastConvfrom($result->id);
                    if ($convfrom == 0) {
                        $convqty = $sQty;
                    } else {
                        $convqty = $sQty / $convfrom;
                    }
                } else {
                    $convqty = $sQty;
                }

                $report['records'][] = [
                    'count' => $no,
                    'product_name' => $result->product,
                    'qty' => number_format($convqty, 2, '.', ''),
                    'sale' => number_format($sale, 2, '.', ''),
                    'discount' => number_format($discount, 2, '.', ''),
                    'sales' => number_format($sales, 2, '.', ''),
                    'cost' => number_format($cost1, 2, '.', ''),
                    'avg_cogs' => number_format($cost, 2, '.', ''),
                    'revenue' => number_format($revenue, 2, '.', ''),
                    'revenue_percent' => number_format($per, 1, '.', ''),
                    'is_type' => 'product'
                ];
            }

            $no++;
            
            // Accumulate totals
            $categoryQty += $convqty;
            $categorySale += $sale;
            $categoryDiscount += $discount;
            $categorySales += $sales;
            $categoryCost += $cost1;
            $categoryRevenue += $revenue;

            $totalQty += $convqty;
            $totalSale += $sale;
            $totalDiscount += $discount;
            $totalSales += $sales;
            $totalCost += $cost1;
            $totalRevenue += $revenue;
        }

        // Add final category total
        $report['records'][] = [
            'cat_total' => 'Total ' . $category,
            'category_qty' => number_format($categoryQty, 2, '.', ''),
            'category_sale' => number_format($categorySale, 2, '.', ''),
            'category_discount' => number_format($categoryDiscount, 2, '.', ''),
            'category_sales' => number_format($categorySales, 2, '.', ''),
            'category_cost' => number_format($categoryCost, 2, '.', ''),
            'category_revenue' => number_format($categoryRevenue, 2, '.', ''),
            'is_type' => 'cat_total'
        ];

        // Get invoice deduction
        $_discount = $this->totalDeduction($postData);

        if ($_discount != 0) {
            $report['records'][] = [
                'grand_total' => 'Deduction on Invoice',
                'total_discount' => number_format($_discount, 2, '.', ''),
                'sale_minus' => number_format($_discount, 2, '.', ''),
                'revenue_minus' => number_format($_discount, 2, '.', ''),
                'is_type' => 'total_discount'
            ];
        }

        $grandDisc = $totalDiscount + $_discount;
        $grandSale = $totalSales + $_discount;

        // Add grand total
        $report['records'][] = [
            'grand_total' => 'Grand Total',
            'total_qty' => number_format($totalQty, 2, '.', ''),
            'total_sale' => number_format($totalSale, 2, '.', ''),
            'total_disc' => number_format($grandDisc, 2, '.', ''),
            'total_sales' => number_format($grandSale, 2, '.', ''),
            'total_cost' => number_format($totalCost, 2, '.', ''),
            'total_revenue' => number_format($totalRevenue + $_discount, 2, '.', ''),
            'is_type' => 'total'
        ];

        return response()->json($report);
    }

    /**
     * Get sale return data
     */
    private function saleReturnReport(array $data)
    {
        $dateRange = "";
        $searchCategory = "";
        $wareh = "";
        $searchProduct = "";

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
        } else {
            $wareh = " AND pd.warehouse_id != ''";
        }

        // Product filter
        if (isset($data['product_id']) && !empty($data['product_id'])) {
            $searchProduct = " AND pd.inv_item_id IN ('{$data['product_id']}')";
        }

        $sql = "SELECT 
                    c.name AS category,
                    c.parent_id as main_id,
                    i.item_name AS product,
                    i.id as id,
                    i.type_id AS type,
                    i.quantity AS qty,
                    MAX(pd.conv_from) as conv_from,
                    i.normal_price as trade,
                    i.sale_price as s_price,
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
                    AND inv.sale_return = '1' 
                    {$searchCategory} 
                    {$searchProduct} 
                    {$dateRange}
                    {$wareh}
                GROUP BY i.id, c.name, c.parent_id, i.item_name, i.type_id, i.quantity, i.normal_price, i.sale_price, i.category_id
                ORDER BY i.category_id DESC, i.item_name ASC";

        return collect(DB::select($sql));
    }

    /**
     * Get conversion factor
     */
    private function getLastConvfrom($id)
    {
        $sql = "SELECT MAX(conv_from) AS conv_from 
                FROM unit_mapping 
                WHERE item_id = '{$id}'";
        
        $result = DB::select($sql);
        
        return !empty($result) && $result[0]->conv_from !== null ? $result[0]->conv_from : 0;
    }

    /**
     * Get total invoice deduction
     */
    private function totalDeduction(array $data)
    {
        $dateRange = "";
        $_dis = 0;

        if (!empty($data['category_id']) || !empty($data['product_id'])) {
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
                    AND sale_return = '1' 
                    {$dateRange}
                    AND discount_invoice != 0";

        $result = DB::select($sql);
        
        return !empty($result) && $result[0]->_discount !== null ? $result[0]->_discount : 0;
    }
}