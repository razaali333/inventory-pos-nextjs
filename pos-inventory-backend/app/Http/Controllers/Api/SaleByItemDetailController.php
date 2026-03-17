<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class SaleByItemDetailController extends Controller
{
    /**
     * Generate Sale By Item Detail Report
     * Report ID: 28
     * Shows detailed invoice transactions for each product
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getItemSaleDetail(Request $request): JsonResponse
    {
        $request->validate([
            'report_id' => 'required|string',
            'report_name' => 'nullable|string',
            'start_date' => 'required|string',
            'end_date' => 'required|string',
            'print_category_report' => 'nullable|string',
            'category_id' => 'nullable|string',
            'item_id' => 'nullable|string',
            'warehouse' => 'nullable|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => $postData['report_id'],
            'report_name' => 'Sale By Item Detail',
            'start_date' => $postData['start_date'],
            'end_date' => $postData['end_date'],
            'print_category_report' => $postData['print_category_report'] ?? '0',
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        $product = '';
        $netprice = 0;
        $itemAmount = 0;
        $totalAmount = 0;

        $reportLines = $this->getItemSaleDetailData($postData);

        foreach ($reportLines as $result) {
            
            // Check if product changed
            if ($product != $result->item_name) {
                
                // Add item total for previous product
                if ($itemAmount > 0) {
                    $report['records'][] = [
                        'pamout_name' => 'Total ' . $product,
                        'item_total' => number_format($itemAmount, 2, '.', ''),
                        'is_type' => 'item_total'
                    ];
                    $itemAmount = 0;
                }
                
                $product = $result->item_name;
                
                // Add product header
                $report['records'][] = [
                    'product_name' => $product,
                    'is_type' => 'item_name'
                ];
            }

            // Format date
            $date = date('Y-m-d', strtotime($result->date));
            $discount = floatval($result->discount);

            // Calculate net price
            if ($result->subtotal == 0) {
                $netprice = floatval($result->price) - ($discount / floatval($result->qty));
            } else {
                $netprice = floatval($result->subtotal) / floatval($result->qty);
            }

            // Determine if it's a return or sale
            $invoiceLabel = 'Inv-' . $result->invno;
            if ($result->sale_return == '1') {
                $invoiceLabel .= ' (Ret)';
            } else {
                $invoiceLabel .= ' (Sale)';
            }

            // Add transaction record
            $report['records'][] = [
                'item_id' => $result->item_id,
                'invoice' => $invoiceLabel,
                'date' => $date,
                'customer' => $result->customer,
                'qty' => number_format($result->qty, 2, '.', ''),
                'price' => number_format($netprice, 2, '.', ''),
                'balance' => number_format($result->subtotal, 2, '.', ''),
                'is_type' => 'product'
            ];

            $itemAmount += floatval($result->subtotal);
            $totalAmount += floatval($result->subtotal);
        }

        // Add final item total
        if ($itemAmount > 0) {
            $report['records'][] = [
                'pamout_name' => 'Total ' . $product,
                'item_total' => number_format($itemAmount, 2, '.', ''),
                'is_type' => 'item_total'
            ];
        }

        // Add grand total
        $report['records'][] = [
            'total' => 'Total',
            'total_amount' => number_format($totalAmount, 2, '.', ''),
            'is_type' => 'total'
        ];

        return response()->json($report);
    }

    /**
     * Get item sale detail data
     */
    private function getItemSaleDetailData(array $data)
    {
        $dateRange = "";
        $searchWarehouse = "";
        $searchProduct = "";
        $searchCategory = "";

        // Date range filter
        if (isset($data['start_date']) && isset($data['end_date']) &&
            !empty($data['start_date']) && !empty($data['end_date'])) {
            
            $startParts = explode('-', $data['start_date']);
            $endParts = explode('-', $data['end_date']);
            
            $startDate = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
            $endDate = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];
            
            $dateRange = "AND p.invoice_date >= '{$startDate}' AND p.invoice_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        // Warehouse filter
        if (isset($data['warehouse']) && $data['warehouse'] != '-1') {
            $searchWarehouse = " AND pos.warehouse_id = '{$data['warehouse']}'";
        }

        // Category filter
        if (isset($data['category_id']) && !empty($data['category_id'])) {
            $searchCategory = " AND i.category_id IN ({$data['category_id']})";
        }

        // Product filter
        if (isset($data['item_id']) && !empty($data['item_id'])) {
            $searchProduct = " pos.inv_item_id = '{$data['item_id']}'";
        } else {
            $searchProduct = " pos.inv_item_id != ''";
        }

        $sql = "SELECT 
                    pos.inv_item_id AS item_id,
                    i.item_name AS item_name,
                    p.invoice_no AS invno,
                    p.sale_return AS sale_return,
                    cust.cust_name AS customer,
                    SUM(pos.inv_item_quantity) AS qty,
                    p.invoice_date AS date,
                    pos.inv_item_price AS price,
                    pos.inv_item_price * (pos.inv_item_discount/100) * pos.inv_item_quantity AS discount,
                    SUM(pos.inv_item_subTotal) AS subtotal
                FROM pos_invoice_detail pos
                LEFT JOIN item i ON pos.inv_item_id = i.id
                LEFT JOIN pos_invoice p ON pos.inv_id = p.invoice_id
                LEFT JOIN customer cust ON p.cust_id = cust.cust_id
                WHERE {$searchProduct} 
                    {$searchWarehouse} 
                    {$searchCategory} 
                    {$dateRange}
                GROUP BY p.invoice_id, pos.inv_item_id, i.item_name, p.invoice_no, p.sale_return, cust.cust_name, p.invoice_date, pos.inv_item_price, pos.inv_item_discount, pos.inv_item_quantity
                ORDER BY i.item_name, p.invoice_id ASC";

        return collect(DB::select($sql));
    }
}