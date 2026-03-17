<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class PurchaseOrderSummaryController extends Controller
{
    /**
     * Generate Purchase Order Summary Report
     * Report ID: 24
     * Shows purchase orders with summary or detailed view
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getPurchaseOrderSummary(Request $request): JsonResponse
    {
        $request->validate([
            'report_name' => 'required|string',
            'start_date' => 'required|string',
            'end_date' => 'required|string',
            'vendor_id' => 'nullable|string',
            'show_invoice_detail' => 'required|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => '24',
            'show_invoice_detail' => $postData['show_invoice_detail'],
            'report_name' => $postData['show_invoice_detail'] == '0' 
                ? $postData['report_name'] 
                : 'Purchase Invoice Detail Summary',
            'end_date' => $postData['end_date'],
            'start_date' => $postData['start_date'],
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        if ($postData['show_invoice_detail'] == '0') {
            // Summary view
            $reportLines = $this->getPurchaseOrderSummary_($postData);
            
            $totalVendPoAmount = 0;
            $totalVendPoQty = 0;
            $allVendTotalPoAmount = 0;
            $allVendTotalPoQty = 0;
            $sno = 1;

            foreach ($reportLines as $result) {
                $qty = $this->getPurchaseInvoiceQty($result->po_id);
                $vendor = $result->po_vend_name;

                if ($result->po_amount !== "0" && $result->po_amount != 0) {
                    $date = explode(" ", $result->po_date);
                    
                    $report['records'][] = [
                        'sno' => $sno,
                        'po_date' => $date[0],
                        'po_vend_name' => $result->po_vend_name,
                        'po_no' => $result->po_no,
                        'po_amount' => number_format($result->po_amount, 2, '.', ''),
                        'po_qty' => number_format($qty, 2, '.', ''),
                        'is_type' => 'entry'
                    ];
                }

                $totalVendPoAmount += floatval($result->po_amount);
                $totalVendPoQty += floatval($qty);
                $allVendTotalPoAmount += floatval($result->po_amount);
                $allVendTotalPoQty += floatval($qty);
                $sno++;
            }

            // Add grand total
            $report['records'][] = [
                'all_vend_total_po_amount' => number_format($allVendTotalPoAmount, 2, '.', ''),
                'all_vend_total_po_qty' => number_format($allVendTotalPoQty, 2, '.', ''),
                'is_type' => 'total'
            ];

        } else {
            // Detail view
            $reportLines = $this->getPurchaseOrderDetailSummary($postData);
            
            $invSubTotal = 0;
            $total = 0;
            $invTotalQty = 0;
            $totalQty = 0;
            $invoiceNo = 0;

            foreach ($reportLines as $result) {
                
                if ($invoiceNo != $result->po_no) {
                    if ($invSubTotal > 0) {
                        $report['records'][] = [
                            'inv_sub_total' => number_format($invSubTotal, 2, '.', ''),
                            'inv_total_qty' => number_format($invTotalQty, 2, '.', ''),
                            'is_type' => 'inv_sub_total'
                        ];
                    }
                    $invSubTotal = 0;
                    $invTotalQty = 0;
                    $invoiceNo = $result->po_no;
                }

                $date = explode(" ", $result->po_date);
                
                $report['records'][] = [
                    'date' => $date[0],
                    'vendor_name' => $result->po_vend_name,
                    'item_name' => $result->item_name,
                    'barcode' => $result->code,
                    'invoice_no' => $result->po_no,
                    'purchase_price' => number_format($result->inv_item_price, 2, '.', ''),
                    'sale_price' => number_format($result->inv_item_sprice, 2, '.', ''),
                    'quantity' => number_format($result->inv_item_quantity, 2, '.', ''),
                    'sub_total' => number_format($result->inv_item_subTotal, 2, '.', ''),
                    'is_type' => 'purchase_invoice_detail'
                ];

                $invSubTotal += floatval($result->inv_item_subTotal);
                $total += floatval($result->inv_item_subTotal);
                $invTotalQty += floatval($result->inv_item_quantity);
                $totalQty += floatval($result->inv_item_quantity);
            }

            // Add final invoice subtotal
            if ($invSubTotal > 0) {
                $report['records'][] = [
                    'inv_sub_total' => number_format($invSubTotal, 2, '.', ''),
                    'inv_total_qty' => number_format($invTotalQty, 2, '.', ''),
                    'is_type' => 'inv_sub_total'
                ];
            }

            // Add grand total
            $report['records'][] = [
                'total' => number_format($total, 2, '.', ''),
                'total_qty' => number_format($totalQty, 2, '.', ''),
                'is_type' => 'total'
            ];
        }

        return response()->json($report);
    }

    /**
     * Get purchase order summary records
     */
    private function getPurchaseOrderSummary_(array $data)
    {
        $dateRange = '';
        $searchVendor = '';

        // Date range filter
        if (isset($data['end_date']) && !empty($data['end_date']) && !empty($data['start_date'])) {
            // Convert DD-MM-YYYY to YYYY-MM-DD format
            $startParts = explode('-', $data['start_date']);
            $endParts = explode('-', $data['end_date']);
            
            $startDate = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
            $endDate = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];
            
            $dateRange = " AND po.invoice_date >= '{$startDate}' AND po.invoice_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        // Vendor filter
        if (isset($data['vendor_id']) && $data['vendor_id'] != '-1') {
            $searchVendor = " AND vend.vendor_id = '{$data['vendor_id']}'";
        }

        $sql = "SELECT 
                    po.invoice_no AS po_no, 
                    po.invoice_id AS po_id, 
                    po.invoice_date AS po_date, 
                    po.invoice_total AS po_amount, 
                    vend.vendor_name AS po_vend_name
                FROM po_invoice po
                LEFT JOIN vendor vend ON (po.vendor_id = vend.vendor_id)
                WHERE po.invoice_id != '' 
                    AND po.invoice_type = '1' 
                    {$dateRange} 
                    {$searchVendor}";

        return collect(DB::select($sql));
    }

    /**
     * Get total quantity for a purchase invoice
     */
    private function getPurchaseInvoiceQty($poId)
    {
        $sql = "SELECT SUM(inv_item_quantity) AS qty
                FROM po_invoice_detail
                WHERE inv_id = '{$poId}'";

        $result = DB::select($sql);
        
        return !empty($result) ? $result[0]->qty : 0;
    }

    /**
     * Get purchase order detail summary records
     */
    private function getPurchaseOrderDetailSummary(array $data)
    {
        $dateRange = '';
        $searchVendor = '';

        // Date range filter
        if (isset($data['end_date']) && !empty($data['end_date']) && !empty($data['start_date'])) {
            // Convert DD-MM-YYYY to YYYY-MM-DD format
            $startParts = explode('-', $data['start_date']);
            $endParts = explode('-', $data['end_date']);
            
            $startDate = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
            $endDate = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];
            
            $dateRange = " AND po.invoice_date >= '{$startDate}' AND po.invoice_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        // Vendor filter
        if (isset($data['vendor_id']) && $data['vendor_id'] != '-1') {
            $searchVendor = " AND vend.vendor_id = '{$data['vendor_id']}'";
        }

        $sql = "SELECT 
                    pod.*, 
                    po.invoice_no AS po_no, 
                    i.item_name AS item_name, 
                    i.item_code AS code, 
                    po.invoice_id AS po_id, 
                    po.invoice_date AS po_date, 
                    po.invoice_total AS po_amount, 
                    vend.vendor_name AS po_vend_name
                FROM po_invoice_detail pod
                LEFT JOIN po_invoice po ON (pod.inv_id = po.invoice_id)
                LEFT JOIN item i ON (pod.inv_item_id = i.id)
                LEFT JOIN vendor vend ON (po.vendor_id = vend.vendor_id)
                WHERE po.invoice_id != '' 
                    AND po.invoice_type = '1' 
                    {$dateRange} 
                    {$searchVendor}
                ORDER BY po.invoice_no";

        return collect(DB::select($sql));
    }
}