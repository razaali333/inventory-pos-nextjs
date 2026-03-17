<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class PurchaseSummaryReportController extends Controller
{
    /**
     * Generate Purchase Summary Report
     * Report ID: 41
     * Shows purchase invoices summary by vendor and date range
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getPurchaseSummaryReport(Request $request): JsonResponse
    {
        $request->validate([
            'report_id' => 'required|string',
            'report_name' => 'required|string',
            'start_date' => 'required|string',
            'end_date' => 'required|string',
            'vendor_id' => 'nullable|string',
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

        $reportLines = $this->getPurchaseSummaryRecord($postData);

        $currentVendor = '';
        $vendorTotal = 0;
        $grandTotal = 0;

        foreach ($reportLines as $result) {
            $time = strtotime($result->invoice_date);
            $date = date('Y-m-d', $time);
            $amount = floatval($result->invoice_total);

            // Check if vendor changed
            if ($currentVendor != '' && $currentVendor != $result->vendor_name) {
                // Add vendor total row
                $report['records'][] = [
                    'vendor_total' => 'Total ' . $currentVendor,
                    'total_amount' => number_format($vendorTotal, 2, '.', ''),
                    'is_type' => 'vendor_total'
                ];
                $vendorTotal = 0;
            }

            $currentVendor = $result->vendor_name;

            // Add bill record
            $report['records'][] = [
                'vendor_name' => $result->vendor_name,
                'orderNo' => $result->invoice_no,
                'date' => $date,
                'amount' => number_format($amount, 2, '.', ''),
                'is_type' => 'bill'
            ];

            $vendorTotal += $amount;
            $grandTotal += $amount;
        }

        // Add final vendor total
        if ($currentVendor != '') {
            $report['records'][] = [
                'vendor_total' => 'Total ' . $currentVendor,
                'total_amount' => number_format($vendorTotal, 2, '.', ''),
                'is_type' => 'vendor_total'
            ];
        }

        // Add grand total
        if (count($reportLines) > 0) {
            $report['records'][] = [
                'grand_total' => 'Grand Total',
                'total_amount' => number_format($grandTotal, 2, '.', ''),
                'is_type' => 'grand_total'
            ];
        }

        return response()->json($report);
    }

    /**
     * Get purchase summary records with filters
     */
    private function getPurchaseSummaryRecord(array $data)
    {
        $dateRange = '';
        $vendor = '';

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

        $sql = "SELECT 
                    v.vendor_name AS vendor_name,
                    p.*
                FROM po_invoice p
                LEFT JOIN vendor v ON (p.vendor_id = v.vendor_id)
                WHERE {$vendor} {$dateRange} AND p.invoice_type = '1'
                ORDER BY v.vendor_name ASC, p.invoice_date ASC";

        return collect(DB::select($sql));
    }
}