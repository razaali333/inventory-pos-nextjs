<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class DailyRepCollectionController extends Controller
{
    /**
     * Generate Daily Sale Rep Collection Report
     * Report ID: 30
     * Shows payment collections grouped by sales representatives
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getDailyRepCollection(Request $request): JsonResponse
    {
        $request->validate([
            'report_id' => 'required|string',
            'report_name' => 'required|string',
            'start_date' => 'required|string',
            'end_date' => 'required|string',
            'rep_id' => 'nullable|string',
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

        $collections = $this->getRepCollectionData($postData);
        
        $currentRep = null;
        $repTotal = 0;
        $netTotal = 0;
        $srNo = 0;

        foreach ($collections as $collection) {
            
            // Check if sales rep changed
            if ($currentRep !== $collection->rep_id) {
                
                // Add previous rep total if exists
                if ($currentRep !== null && $repTotal > 0) {
                    $report['records'][] = [
                        'rep_name' => 'Total ' . $currentRep,
                        'rep_total' => number_format($repTotal, 2, '.', ''),
                        'is_type' => 'rep_total'
                    ];
                    $repTotal = 0;
                }
                
                $currentRep = $collection->rep_name;
                $srNo = 0;
                
                // Add rep header
                $report['records'][] = [
                    'rep_name' => $collection->rep_name,
                    'is_type' => 'rep_header'
                ];
            }

            $srNo++;
            
            // Add collection record
            $report['records'][] = [
                'sr_no' => (string)$srNo,
                'customer_name' => $collection->customer_name,
                'amount' => number_format($collection->amount, 2, '.', ''),
                'date' => date('d-m-y', strtotime($collection->payment_date)),
                'is_type' => 'collection'
            ];

            $repTotal += floatval($collection->amount);
            $netTotal += floatval($collection->amount);
        }

        // Add final rep total
        if ($currentRep !== null && $repTotal > 0) {
            $report['records'][] = [
                'rep_name' => 'Total ' . $currentRep,
                'rep_total' => number_format($repTotal, 2, '.', ''),
                'is_type' => 'rep_total'
            ];
        }

        // Add net total
        $report['records'][] = [
            'net_total' => number_format($netTotal, 2, '.', ''),
            'is_type' => 'net_total'
        ];

        return response()->json($report);
    }

    /**
     * Get collection data grouped by sales rep
     */
    private function getRepCollectionData(array $data)
    {
        $dateRange = "";
        $repFilter = "";

        // Date range filter
        if (isset($data['start_date']) && isset($data['end_date']) &&
            !empty($data['start_date']) && !empty($data['end_date'])) {
            
            $startParts = explode('-', $data['start_date']);
            $endParts = explode('-', $data['end_date']);
            
            $startDate = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
            $endDate = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];
            
            $dateRange = "AND j.entry_date >= '{$startDate}' AND j.entry_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        // Sales rep filter
        if (isset($data['rep_id']) && $data['rep_id'] != '-1') {
            $repFilter = " AND rep.id = '{$data['rep_id']}'";
        }

        DB::statement("SET SQL_BIG_SELECTS=1");

        // Method 1: Direct link from customer to sales rep
        // Use this if customer table has salesrep_id field
        $sql = "SELECT 
                    rep.id as rep_id,
                    rep.salesrep_name AS rep_name,
                    cust.cust_name AS customer_name,
                    ABS(j.journal_amount) AS amount,
                    j.entry_date AS payment_date,
                    j.ref_id
                FROM account_journal j
                INNER JOIN customer cust ON (cust.cust_acc_id = j.acc_id)
                LEFT JOIN salesrep rep ON (cust.salesrep_id = rep.id)
                WHERE j.type = 'CUST_PAYME'
                    {$dateRange}
                    {$repFilter}
                    AND j.journal_amount < 0
                ORDER BY rep.salesrep_name, j.entry_date";
        ds($sql);
        /* Alternative Method 2: Through invoice
        // Use this if you need to get sales rep from the related invoice
        $sql = "SELECT 
                    rep.id as rep_id,
                    rep.salesrep_name AS rep_name,
                    cust.cust_name AS customer_name,
                    ABS(j.journal_amount) AS amount,
                    j.entry_date AS payment_date
                FROM account_journal j
                INNER JOIN customer cust ON (cust.cust_acc_id = j.acc_id)
                LEFT JOIN pos_invoice inv ON (j.ref_id = inv.invoice_id)
                LEFT JOIN salesrep rep ON (inv.salesrep_id = rep.id)
                WHERE j.type = 'CUST_PAYME'
                    {$dateRange}
                    {$repFilter}
                    AND j.journal_amount < 0
                ORDER BY rep.salesrep_name, j.entry_date";
        */

        /* Alternative Method 3: Through salesrep_detail
        // Use this if ref_id in salesrep_detail matches the journal entry_id (not ref_id)
        $sql = "SELECT 
                    rep.id as rep_id,
                    rep.salesrep_name AS rep_name,
                    cust.cust_name AS customer_name,
                    ABS(j.journal_amount) AS amount,
                    j.entry_date AS payment_date
                FROM account_journal j
                INNER JOIN customer cust ON (cust.cust_acc_id = j.acc_id)
                INNER JOIN salesrep_detail rep_det ON (rep_det.ref_id = j.entry_id)
                LEFT JOIN salesrep rep ON (rep_det.salesrep_id = rep.id)
                WHERE j.type = 'CUST_PAYME'
                    {$dateRange}
                    {$repFilter}
                    AND j.journal_amount < 0
                ORDER BY rep.salesrep_name, j.entry_date";
        */

        return collect(DB::select($sql));
    }
}