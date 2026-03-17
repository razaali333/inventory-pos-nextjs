<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class SalesReportController extends Controller
{
    /**
     * Generate Sales Report
     * Report ID: 26
     * Complex report with warehouse, category, service groupings and detailed calculations
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getreport(Request $request): JsonResponse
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
            'warehouse' => 'nullable|string',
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

        $reportLines = $this->saleReport($postData);
        
        $category = "";
        $category1 = "";
        $categoryQty = $categorySale = $categoryDiscount = $categorySales = $categoryCost = $categoryRevenue = 0;
        $warehouseQty = $warehouseSale = $warehouseDiscount = $warehouseSales = $warehouseCost = $warehouseRevenue = 0;
        $totalQty = $totalSale = $totalDiscount = $totalSales = $totalCost = $totalRevenue = 0;
        $qty = $sQty = $sale = $discount = $sales = $cost = $revenue = 0;
        $warehouses = '';
        $service = '';
        $no = 1;
        $netreturn = 0;
        $convqty = 0;
        $convfrom = 0;

        foreach ($reportLines as $result) {
            
            // Check if category changed
            if ($category != $result->category) {
                if ($categorySales != 0) {
                    $report['records'][] = [
                        'cat_total' => $category,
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

            // Check if warehouse changed
            if ($warehouses != $result->warehouse) {
                if ($warehouseQty != 0) {
                    $report['records'][] = [
                        'ware_total' => $warehouses,
                        'warehouse_qty' => number_format($warehouseQty, 2, '.', ''),
                        'warehouse_sale' => number_format($warehouseSale, 2, '.', ''),
                        'warehouse_discount' => number_format($warehouseDiscount, 2, '.', ''),
                        'warehouse_sales' => number_format($warehouseSales, 2, '.', ''),
                        'warehouse_cost' => number_format($warehouseCost, 2, '.', ''),
                        'warehouse_revenue' => number_format($warehouseRevenue, 2, '.', ''),
                        'is_type' => 'ware_total'
                    ];
                    
                    $warehouseQty = $warehouseSale = $warehouseDiscount = $warehouseSales = $warehouseCost = $warehouseRevenue = 0;
                }

                $warehouses = $result->warehouse;
                $report['records'][] = [
                    'warehouse' => $warehouses,
                    'is_type' => 'warehouse'
                ];
            }

            // Category header
            if ($category1 != $result->category) {
                $category1 = $result->category;
                $report['records'][] = [
                    'category_name' => $category1,
                    'is_type' => 'category'
                ];
            }

            // Service type header
            if ($service != $result->type) {
                $service = $result->type;
                if ($service == 1) {
                    $report['records'][] = [
                        'service' => 'Inventory',
                        'is_type' => 'service'
                    ];
                } else {
                    $report['records'][] = [
                        'service' => 'Service',
                        'is_type' => 'service'
                    ];
                }
            }

            // Calculate values
            $qty = floatval($result->qty);
            $sQty = floatval($result->s_qty);
            $sale = floatval($result->sale);
            $discount = floatval($result->discount);
            $sales = $sale - $discount;
            $cost = $sQty > 0 ? floatval($result->item_cost) / $sQty : 0;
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
                    'item_id' => $result->item_id,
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

            $warehouseQty += $convqty;
            $warehouseSale += $sale;
            $warehouseDiscount += $discount;
            $warehouseSales += $sales;
            $warehouseCost += $cost1;
            $warehouseRevenue += $revenue;

            $totalQty += $convqty;
            $totalSale += $sale;
            $totalDiscount += $discount;
            $totalSales += $sales;
            $totalCost += $cost1;
            $totalRevenue += $revenue;
        }

        // Add final category total
        $report['records'][] = [
            'cat_total' => $category,
            'category_qty' => number_format($categoryQty, 2, '.', ''),
            'category_sale' => number_format($categorySale, 2, '.', ''),
            'category_discount' => number_format($categoryDiscount, 2, '.', ''),
            'category_sales' => number_format($categorySales, 2, '.', ''),
            'category_cost' => number_format($categoryCost, 2, '.', ''),
            'category_revenue' => number_format($categoryRevenue, 2, '.', ''),
            'is_type' => 'cat_total'
        ];

        // Add final warehouse total
        $report['records'][] = [
            'ware_total' => $warehouses,
            'warehouse_qty' => number_format($warehouseQty, 2, '.', ''),
            'warehouse_sale' => number_format($warehouseSale, 2, '.', ''),
            'warehouse_discount' => number_format($warehouseDiscount, 2, '.', ''),
            'warehouse_sales' => number_format($warehouseSales, 2, '.', ''),
            'warehouse_cost' => number_format($warehouseCost, 2, '.', ''),
            'warehouse_revenue' => number_format($warehouseRevenue, 2, '.', ''),
            'is_type' => 'ware_total'
        ];

        // Get invoice discount
        $_discount = $this->totalDiscount($postData);

        if ($_discount != 0) {
            $report['records'][] = [
                'grand_total' => 'Discount on Invoice',
                'total_discount' => number_format($_discount, 2, '.', ''),
                'sale_minus' => number_format($_discount, 2, '.', ''),
                'revenue_minus' => number_format($_discount, 2, '.', ''),
                'is_type' => 'total_discount'
            ];
        }

        $grandDisc = $totalDiscount + $_discount;
        $grandSale = $totalSales - $_discount;

        // Add grand total
        $report['records'][] = [
            'grand_total' => 'Grand Total',
            'total_qty' => number_format($totalQty, 2, '.', ''),
            'total_sale' => number_format($totalSale, 2, '.', ''),
            'total_disc' => number_format($grandDisc, 2, '.', ''),
            'total_sales' => number_format($grandSale, 2, '.', ''),
            'total_cost' => number_format($totalCost, 2, '.', ''),
            'total_revenue' => number_format($totalRevenue - $_discount, 2, '.', ''),
            'is_type' => 'total'
        ];

        // Get sale return data
        $_saleReturn = $this->totalSaleReturn($postData);
        
        if (isset($_saleReturn[0]['return_sale']) && $_saleReturn[0]['return_sale'] != 0) {
            $retDisc = floatval($_saleReturn[0]['return_discount']);
            $retSale = floatval($_saleReturn[0]['return_sale']);
            $netreturn = $retSale - $retDisc;
            $netSubTotal=$grandSale + (-1 * $netreturn);
            $netCost=$totalCost + (-1 * $_saleReturn[0]['return_cost']);
            $netRevenue=$netSubTotal-$netCost;
            $report['records'][] = [
                'sale_return' => 'Sale Return',
                'return_qty' => number_format($_saleReturn[0]['return_qty'], 2, '.', ''),
                'return_discount' => number_format($retDisc, 2, '.', ''),
                'return_sale' => number_format($retSale, 2, '.', ''),
                'return_sales' => number_format($netreturn, 2, '.', ''),
                'return_cost' => number_format($_saleReturn[0]['return_cost'], 2, '.', ''),
                'return_revenues' => number_format(-1 * ((-1 * $netreturn) - (-1 * $_saleReturn[0]['return_cost'])), 2, '.', ''),
                'is_type' => 'total_return_sale'
            ];

            // Add net total
            $report['records'][] = [
                'net_sale' => 'Net Total',
                'net_qty' => number_format($totalQty - (-1 * $_saleReturn[0]['return_qty']), 2, '.', ''),
                'net_salee' => number_format($totalSale + (-1 * $retSale), 2, '.', ''),
                'net_discount' => number_format($grandDisc - (-1 * $retDisc), 2, '.', ''),
                'net_sales' => number_format($grandSale + (-1 * $netreturn), 2, '.', ''),
                'net_cost' => number_format($totalCost + (-1 * $_saleReturn[0]['return_cost']), 2, '.', ''),
                'net_revenue' => number_format($netRevenue, 2, '.', ''),
                'is_type' => 'net_total'
            ];
        }

        return response()->json($report);
    }

    /**
     * Get sales data
     */
    private function saleReport(array $data)
    {
        $dateRange = "";
        $searchCategory = "";
        $allCatCol = "";
        $allCat = "";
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
        }

        // Warehouse filter
        if (isset($data['warehouse']) && $data['warehouse'] != '-1') {
            $warehouse = $data['warehouse'];
            $wareh = " AND pd.warehouse_id = '{$warehouse}'";
        }

        // Product filter
        if (isset($data['product_id']) && !empty($data['product_id'])) {
            $searchProduct = " AND pd.inv_item_id IN ('{$data['product_id']}')";
        }

        // Category report type
        $category = "category";
        if (isset($data['print_category_report']) && $data['print_category_report'] == 1) {
            $category = "sub_cat";
            $allCatCol = ", d.parent_id AS m_parent, d.name AS category, d.id AS m_id";
            $allCat = " LEFT JOIN category d ON (d.id = c.parent_id)";
        }

$sql = "SELECT 
    pd.inv_item_id AS item_id,
    c.name AS {$category},
    c.parent_id AS main_id,
    i.item_name AS product,
    i.id AS id,
    pd.warehouse_id AS ware_id,
    w.warehouse_name AS warehouse,
    i.type_id AS type,
    i.quantity AS qty,
    pd.conv_from,
    i.normal_price AS trade,
    i.sale_price AS s_price,
    SUM(pd.inv_item_price * pd.item_quantity) AS sale,
    SUM((pd.inv_item_price * (pd.inv_item_discount / 100)) * pd.item_quantity) AS discount,
    SUM(pd.inv_item_subTotal) AS sales,
    SUM(pd.item_purchase_price * pd.item_quantity) AS item_cost,
    SUM(pd.inv_item_quantity) AS s_qty
    {$allCatCol}
FROM pos_invoice_detail AS pd
LEFT JOIN pos_invoice inv ON (pd.inv_id = inv.invoice_id)
LEFT JOIN item i ON (pd.inv_item_id = i.id)
LEFT JOIN category c ON (c.id = i.category_id)
LEFT JOIN warehouses w ON (w.warehouse_id = pd.warehouse_id)
{$allCat}
WHERE inv.invoice_status >= '2' 
    AND inv.sale_return = '0' 
    {$searchCategory} 
    {$searchProduct} 
    {$dateRange}
    {$wareh}
GROUP BY 
    pd.inv_item_id,
    i.item_name,
    i.id,
    i.type_id,
    i.quantity,
    c.name,
    c.parent_id,
    pd.warehouse_id,
    w.warehouse_name,
    pd.conv_from,
    i.normal_price,
    i.sale_price
ORDER BY 
    w.warehouse_id, 
    i.category_id DESC, 
    i.item_name ASC";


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
     * Get total invoice discount
     */
    private function totalDiscount(array $data)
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
                    AND sale_return = '0' 
                    {$dateRange}
                    AND discount_invoice != 0";

        $result = DB::select($sql);
        
        return !empty($result) && $result[0]->_discount !== null ? $result[0]->_discount : 0;
    }

    /**
     * Get total sale return data
     */
    private function totalSaleReturn(array $data)
    {
        $dateRange = "";

        if (isset($data['start_date']) && isset($data['end_date']) &&
            !empty($data['start_date']) && !empty($data['end_date'])) {
            
            $startParts = explode('-', $data['start_date']);
            $endParts = explode('-', $data['end_date']);
            
            $startDate = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
            $endDate = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];
            
            $dateRange = "AND updated_date >= '{$startDate}' AND updated_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        $sql = "SELECT 
                    SUM(pd.inv_item_quantity) AS return_qty,
                    SUM(pd.inv_item_price * pd.item_quantity) AS return_sale,
                    SUM((pd.inv_item_price * (pd.inv_item_discount/100)) * pd.item_quantity) AS return_discount,
                    SUM(pd.inv_item_subTotal) AS return_sales,
                    SUM(pd.item_purchase_price * pd.item_quantity) AS return_cost
                FROM pos_invoice_detail pd
                LEFT JOIN pos_invoice inv ON (pd.inv_id = inv.invoice_id)
                WHERE inv.invoice_status >= '2' 
                    AND inv.sale_return = '1' 
                    {$dateRange}";

        $result = DB::select($sql);
        
        return $result ? [(array)$result[0]] : [['return_qty' => 0, 'return_sale' => 0, 'return_discount' => 0, 'return_sales' => 0, 'return_cost' => 0]];
    }
}