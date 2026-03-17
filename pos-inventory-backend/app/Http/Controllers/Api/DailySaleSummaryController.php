<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class DailySaleSummaryController extends Controller
{
    /**
     * Generate Daily Sale Report Summary
     * Report ID: 12
     * Shows daily sales grouped by customer region
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getDailySaleReport(Request $request): JsonResponse
    {
        $request->validate([
            'report_id' => 'required|string',
            'report_name' => 'required|string',
            'start_date' => 'required|string',
            'end_date' => 'required|string',
            'customer_region' => 'nullable|string',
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

        $reportLines = $this->dailySaleReport($postData);
        
        $totalInvoices = $totalQty = $totalAmount = $totalDays = 0;
        $region = '';
        $regionQty = 0;

        foreach ($reportLines as $result) {
            $date = explode(" ", $result->date);
            $invoices = $result->invoices;
            
            // Get invoice totals
            $totalAmountInvoice = $this->totalAmountInvoice($invoices);

            // Check if region changed
            if ($region != $result->region) {
                
                // Add region total for previous region
                if ($regionQty != 0) {
                    $report['records'][] = [
                        'total_reg' => 'Total ' . $region,
                        'reg_qty' => $regionQty,
                        'is_type' => 'region'
                    ];
                    $regionQty = 0;
                    $totalDays = 0;
                }
                
                $region = $result->region;
            }
            
            // Add daily record
            $report['records'][] = [
                'date' => $date[0],
                'invoices' => $totalAmountInvoice['no'],
                'qty' => $result->qty,
                'amount' => number_format($totalAmountInvoice['amount'], 2, '.', ''),
                'is_type' => 'daily'
            ];

            $totalDays++;
            $totalInvoices += intval($result->no);
            $totalQty += floatval($result->qty);
            $regionQty += floatval($result->qty);
            $totalAmount += floatval($totalAmountInvoice['amount']);
        }

        // Add final region total
        if ($regionQty != 0) {
            $report['records'][] = [
                'total_reg' => 'Total ' . $region,
                'reg_qty' => $regionQty,
                'is_type' => 'region'
            ];
        }

        // Add grand total
        $report['records'][] = [
            'total_days' => 'Total ' . $totalDays . ' Days',
            'total_invoices' => $totalInvoices,
            'total_qty' => $totalQty,
            'total_amount' => number_format($totalAmount, 2, '.', ''),
            'is_type' => 'total'
        ];

        return response()->json($report);
    }

    /**
     * Get daily sale data grouped by region and date
     */
    private function dailySaleReport(array $data)
    {
        $dateRange = "";
        $searchCustomer = "";

        // Date range filter
        if (isset($data['start_date']) && isset($data['end_date']) &&
            !empty($data['start_date']) && !empty($data['end_date'])) {
            
            $startParts = explode('-', $data['start_date']);
            $endParts = explode('-', $data['end_date']);
            
            $startDate = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
            $endDate = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];
            
            $dateRange = "AND invoice_date >= '{$startDate}' AND invoice_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        // Customer region filter
        if (isset($data['customer_region']) && $data['customer_region'] != '-1') {
            $searchCustomer = " AND cust.cust_group_id = '{$data['customer_region']}'";
        }

        $sql = "SELECT 
                    COUNT(DISTINCT(inv.invoice_id)) AS no,
                    GROUP_CONCAT(DISTINCT(inv.invoice_id)) AS invoices,
                    DATE(inv.invoice_date) AS date,
                    SUM(inv.invoice_total) AS amount,
                    grp.cust_group_name AS region,
                    SUM(pos.inv_item_quantity) AS qty
                FROM pos_invoice inv
                LEFT JOIN customer cust ON (cust.cust_id = inv.cust_id)
                LEFT JOIN customer_groups grp ON (grp.id = cust.cust_group_id)
                LEFT JOIN pos_invoice_detail pos ON (pos.inv_id = inv.invoice_id)
                WHERE inv.invoice_status >= 2 
                    {$dateRange}
                    {$searchCustomer}
                GROUP BY DATE(inv.invoice_date), grp.id, grp.cust_group_name
                ORDER BY grp.cust_group_name, DATE(inv.invoice_date)";

        return collect(DB::select($sql));
    }

    /**
     * Get total amount for specific invoices
     */
    private function totalAmountInvoice($invoices)
    {
        // Amount query
        $sqlAmount = "SELECT SUM(invoice_total) AS amount 
                      FROM pos_invoice 
                      WHERE invoice_id IN ({$invoices})";
        
        $resultAmount = DB::select($sqlAmount);
        $amount = !empty($resultAmount) && $resultAmount[0]->amount !== null ? $resultAmount[0]->amount : 0;

        // Count query
        $sqlCount = "SELECT COUNT(invoice_id) AS no 
                     FROM pos_invoice 
                     WHERE invoice_id IN ({$invoices})";
        
        $resultCount = DB::select($sqlCount);
        $no = !empty($resultCount) && $resultCount[0]->no !== null ? $resultCount[0]->no : 0;

        return [
            'amount' => $amount,
            'no' => $no
        ];
    }
}