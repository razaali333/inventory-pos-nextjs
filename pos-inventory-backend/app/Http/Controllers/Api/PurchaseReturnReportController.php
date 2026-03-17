<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class PurchaseReturnReportController extends Controller
{
    /**
     * Generate Purchase Return Report
     * Report ID: 43
     * Shows purchase return information grouped by category and vendor
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getPurchaseReturnReport(Request $request): JsonResponse
    {
        $request->validate([
            'report_id' => 'required|string',
            'report_name' => 'required|string',
            'start_date' => 'required|string',
            'end_date' => 'required|string',
            'vendor_id' => 'nullable|string',
            'product_id' => 'nullable|string',
            'print_category_report' => 'nullable|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => $postData['report_id'],
            'start_date' => $postData['start_date'],
            'end_date' => $postData['end_date'],
            'print_category_report' => $postData['print_category_report'],
            'report_name' => $postData['report_name'],
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        $category = '';
        $vendor = '';
        $catAmount = 0;
        $vendorAmount = 0;
        $totalAmount = 0;

        $reportLines = $this->getPurchaseReturnRecord($postData);

        foreach ($reportLines as $result) {
            
            // Check if category changed
            if ($category != $result->category) {
                // Add previous category total
                if ($catAmount > 0) {
                    $report['records'][] = [
                        'cat_name' => 'Total ' . $category,
                        'cat_total' => number_format($catAmount, 2, '.', ''),
                        'is_type' => 'cat_total'
                    ];
                    $catAmount = 0;
                }
                
                $category = $result->category;
                $report['records'][] = [
                    'category_name' => $category,
                    'is_type' => 'category'
                ];
            }

            // Check if vendor changed
            if ($vendor != $result->vendor) {
                // Add previous vendor total
                if ($vendorAmount > 0) {
                    $report['records'][] = [
                        'vendor_name' => 'Total ' . $vendor,
                        'vendor_total' => number_format($vendorAmount, 2, '.', ''),
                        'is_type' => 'vendor_total'
                    ];
                    $vendorAmount = 0;
                }
                
                $vendor = $result->vendor;
                $report['records'][] = [
                    'vendor_name' => $vendor,
                    'is_type' => 'vendor'
                ];
            }

            // Calculate amount: qty * price
            $amount = floatval($result->qty) * floatval($result->price);

            // Add product record
            $report['records'][] = [
                'item_name' => $result->item_name,
                'qty' => number_format($result->qty, 2, '.', ''),
                'price' => number_format($result->price, 2, '.', ''),
                'amount' => number_format($amount, 2, '.', ''),
                'is_type' => 'product'
            ];

            $catAmount += $amount;
            $vendorAmount += $amount;
            $totalAmount += $amount;
        }

        // Add final vendor total
        if ($vendorAmount > 0) {
            $report['records'][] = [
                'vendor_name' => 'Total ' . $vendor,
                'vendor_total' => number_format($vendorAmount, 2, '.', ''),
                'is_type' => 'vendor_total'
            ];
        }

        // Add final category total
        if ($catAmount > 0) {
            $report['records'][] = [
                'cat_name' => 'Total ' . $category,
                'cat_total' => number_format($catAmount, 2, '.', ''),
                'is_type' => 'cat_total'
            ];
        }

        // Add grand total
        if (count($reportLines) > 0) {
            $report['records'][] = [
                'total' => 'Total',
                'total_amount' => number_format($totalAmount, 2, '.', ''),
                'is_type' => 'total'
            ];
        }

        return response()->json($report);
    }

    /**
     * Get purchase return records with filters
     */
    private function getPurchaseReturnRecord(array $data)
    {
        $dateRange = '';
        $vendor = '';
        $searchProduct = '';

        // Product filter
        if (isset($data['product_id']) && !empty($data['product_id'])) {
            $searchProduct = " AND po.inv_item_id = " . $data['product_id'];
        } else {
            $searchProduct = " AND po.inv_item_id != ''";
        }

        // Date range filter
        if (!empty($data['start_date']) && !empty($data['end_date'])) {
            // Convert DD-MM-YYYY to YYYY-MM-DD format
            $startParts = explode('-', $data['start_date']);
            $endParts = explode('-', $data['end_date']);
            
            $startDate = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
            $endDate = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];
            
            $dateRange = " AND p.invoice_date >= '{$startDate}' AND p.invoice_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        // Vendor filter
        if (!empty($data['vendor_id'])) {
            if ($data['vendor_id'] == 'All' || $data['vendor_id'] == '-1') {
                $vendor = " p.vendor_id != ''";
            } else {
                $vendorId = $data['vendor_id'];
                $vendor = " p.vendor_id = '{$vendorId}'";
            }
        } else {
            $vendor = " p.vendor_id != ''";
        }

        // Note: invoice_type='2' for purchase returns
        $sql = "SELECT 
                    v.vendor_name AS vendor,
                    i.item_name,
                    c.name AS category,
                    SUM(po.inv_item_quantity) AS qty,
                    po.inv_item_price AS price
                FROM po_invoice p
                LEFT JOIN po_invoice_detail po ON (p.invoice_id = po.inv_id)
                LEFT JOIN vendor v ON (v.vendor_id = p.vendor_id)
                LEFT JOIN item i ON (i.id = po.inv_item_id)
                LEFT JOIN category c ON (c.id = i.category_id)
                WHERE {$vendor} {$dateRange} {$searchProduct} AND p.invoice_type = '2'
                GROUP BY po.inv_item_id, p.vendor_id, i.item_name, v.vendor_name, c.name, po.inv_item_price
                ORDER BY c.name ASC, p.vendor_id ASC";

        return collect(DB::select($sql));
    }
}