<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class VendorPaymentSummaryController extends Controller
{
    /**
     * Generate Vendor Payment Summary Report
     * Report ID: 23
     * Shows vendor payment transactions grouped by vendor with totals
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getVendorPaymentSummary(Request $request): JsonResponse
    {
        $request->validate([
            'report_name' => 'required|string',
            'start_date' => 'required|string',
            'end_date' => 'required|string',
            'vendor_id' => 'nullable|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => '23',
            'report_name' => $postData['report_name'],
            'end_date' => $postData['end_date'],
            'start_date' => $postData['start_date'],
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        $reportLines = $this->getVendorPayment($postData);

        $vendorTotalPayAmount = 0;
        $totalPayAmount = 0;
        $sno = 1;
        $vendor = '';

        foreach ($reportLines as $result) {
            
            // Check if vendor changed
            if ($vendor != $result->vendor_name) {
                // Add previous vendor total if exists
                if ($vendorTotalPayAmount != 0) {
                    $report['records'][] = [
                        'text' => 'Total ' . $vendor,
                        'vendor_total_pay_amount' => number_format($vendorTotalPayAmount, 2, '.', ''),
                        'is_type' => 'vendor_total'
                    ];
                    $vendorTotalPayAmount = 0;
                }
            }

            $vendor = $result->vendor_name;

            // Only add entry if journal_amount is not 0
            if ($result->journal_amount !== "0" && $result->journal_amount != 0) {
                $payMethod = $this->getVendorPayType($result->ref_id);
                
                $report['records'][] = [
                    'sno' => $sno,
                    'vendor_name' => $result->vendor_name,
                    'pay_method' => $payMethod,
                    'pay_date' => date('d-m-Y', strtotime($result->entry_date)),
                    'pay_amount' => number_format($result->journal_amount, 2, '.', ''),
                    'des' => $result->journal_details ?? '',
                    'is_type' => 'entry'
                ];
            }

            $vendorTotalPayAmount += floatval($result->journal_amount);
            $totalPayAmount += floatval($result->journal_amount);
            $sno++;
        }

        // Add final vendor total
        if ($vendorTotalPayAmount != 0) {
            $report['records'][] = [
                'text' => 'Total ' . $vendor,
                'vendor_total_pay_amount' => number_format($vendorTotalPayAmount, 2, '.', ''),
                'is_type' => 'vendor_total'
            ];
        }

        // Add grand total
        if (count($reportLines) > 0) {
            $report['records'][] = [
                'total_pay_amount' => number_format($totalPayAmount, 2, '.', ''),
                'is_type' => 'total'
            ];
        }

        return response()->json($report);
    }

    /**
     * Get vendor payment records
     */
    private function getVendorPayment(array $data)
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
            
            $dateRange = " AND acc.entry_date >= '{$startDate}' AND acc.entry_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        // Vendor filter
        if (isset($data['vendor_id']) && $data['vendor_id'] != '-1') {
            $searchVendor = " AND vend.vendor_id = '{$data['vendor_id']}'";
        }

        $sql = "SELECT vend.*, acc.*
                FROM vendor AS vend
                LEFT JOIN account_journal acc ON (vend.vendor_acc_id = acc.acc_id)
                WHERE acc.type = 'VENDOR_PAY' {$dateRange} {$searchVendor}
                ORDER BY vend.vendor_name";

        return collect(DB::select($sql));
    }

    /**
     * Get vendor payment type/method
     */
    private function getVendorPayType($refId)
    {
        $sql = "SELECT ach.acc_name AS acc_name
                FROM account_journal AS acc
                LEFT JOIN account_chart ach ON (acc.acc_id = ach.acc_id)
                WHERE acc.type = 'VENDOR_PAY' AND acc.ref_id = '{$refId}' AND acc.journal_amount < 0";

        $result = DB::select($sql);
        
        return !empty($result) ? $result[0]->acc_name : '';
    }
}