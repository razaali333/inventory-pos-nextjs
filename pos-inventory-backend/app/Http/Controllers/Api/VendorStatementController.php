<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class VendorStatementController extends Controller
{
    /**
     * Generate Vendor Statement Report (Vendor Aging/Ledger)
     * Report ID: 25
     * Shows all transactions for a specific vendor with running balance
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getVendorAging(Request $request): JsonResponse
    {
        $request->validate([
            'report_id' => 'required|string',
            'report_name' => 'required|string',
            'start_date' => 'required|string',
            'end_date' => 'required|string',
            'vendor_id' => 'required|string',
            'print_category_report' => 'nullable|string',
            'warehouse' => 'nullable|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => $postData['report_id'],
            'start_date' => $postData['start_date'],
            'end_date' => $postData['end_date'],
            'print_category_report' => $postData['print_category_report'] ?? '0',
            'report_name' => $postData['report_name'],
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        // Get vendor details
        $sql = "SELECT * FROM vendor WHERE vendor_id = {$postData['vendor_id']}";
        $vendorResult = DB::select($sql);
        
        if (empty($vendorResult)) {
            return response()->json(['error' => 'Vendor not found'], 404);
        }

        $vendorRow = $vendorResult[0];
        $vendor = $vendorRow->vendor_name;

        // Add vendor header
        $report['records'][] = [
            'payee' => $vendor,
            'acc_id' => '',
            'number' => '',
            'ref_id' => '',
            'date' => '',
            'account' => '',
            'detail' => '',
            'increase' => '',
            'decrease' => '',
            'balance' => '',
            'class' => '',
            'is_type' => 'vendor'
        ];

        // Get previous balance (opening balance)
        $preRow = $this->getPreviousVendorBalance($postData);
        $prev = isset($preRow['pre_total']) && $preRow['pre_total'] != null ? floatval($preRow['pre_total']) : 0;

        // Add opening balance row
        $report['records'][] = [
            'payee' => $vendor,
            'acc_id' => '',
            'number' => '',
            'ref_id' => '',
            'date' => '',
            'account' => '',
            'detail' => 'Opening Balance',
            'increase' => '',
            'decrease' => '',
            'balance' => number_format($prev * -1, 2, '.', ''),
            'class' => 'invoice',
            'is_type' => 'previous'
        ];

        $balance = $prev * -1;

        // Get all transactions
        $results = $this->getVendorRegisterPaid($postData);

        $addSale = 0;
        $poReturn = false;
        $i = 0;

        foreach ($results as $result) {
            
            // Determine increase and decrease
            // For vendor accounts: negative journal amounts = increase (purchases), positive = decrease (payments)
            $increase = floatval($result->journal_amount) < 0 ? -1 * floatval($result->journal_amount) : 0;
            $decrease = floatval($result->journal_amount) > 0 ? floatval($result->journal_amount) : 0;

            $number = $result->num ? ($result->num < 0 ? -1 * $result->num : $result->num) : 0;

            // Handle purchase discount
            if ($result->journal_type == "P_DIS") {
                $increase = -1 * $increase;
            }

            // Calculate running balance
            $balance = $balance + $increase - $decrease;

            // Handle grouped transactions (same invoice number)
            if (
                $result->num > 0 && 
                $i + 1 < count($results) && 
                $results[$i + 1]->num == $result->num && 
                $results[$i + 1]->acc_id == $result->acc_id && 
                $results[$i + 1]->acc_id == "1"
            ) {
                if ($increase > 0) {
                    $addSale = $addSale + $increase;
                } else {
                    $poReturn = true;
                    $addSale = $addSale + $decrease;
                }
            } else {
                // Process accumulated sale amounts
                if ($poReturn == false) {
                    $increase = $increase + $addSale;
                } else {
                    $poReturn = false;
                    $decrease = $decrease + $addSale;
                }

                // Special handling for specific account
                if ($result->acc_id == 10 && $increase < 0) {
                    $increase = -1 * $increase;
                }

                $addSale = 0;

                // Add transaction record
                $report['records'][] = [
                    'payee' => $result->vendor_name ?? '',
                    'acc_id' => $result->acc_id,
                    'number' => '',
                    'ref_id' => $result->ref_id,
                    'date' => date('d/m/Y', strtotime($result->entry_date)),
                    'account' => $result->acc_name ?? '',
                    'detail' => $result->description ?? '',
                    'increase' => $increase == 0 ? '' : number_format($increase, 2, '.', ''),
                    'decrease' => $decrease == 0 ? '' : number_format($decrease, 2, '.', ''),
                    'balance' => number_format($balance, 2, '.', ''),
                    'class' => '',
                    'is_type' => 'invoice'
                ];
            }

            $i++;
        }

        return response()->json($report);
    }

    /**
     * Get vendor register paid transactions
     */
    private function getVendorRegisterPaid(array $data)
    {
        // Get vendor account ID
        $sql = "SELECT * FROM vendor WHERE vendor_id = {$data['vendor_id']}";
        $result = DB::select($sql);
        
        if (empty($result)) {
            return collect([]);
        }

        $vendorAccId = $result[0]->vendor_acc_id;

        // Date range filter
        $dateRange = '';
        if (isset($data['start_date']) && isset($data['end_date']) && 
            !empty($data['start_date']) && !empty($data['end_date'])) {
            
            $startParts = explode('-', $data['start_date']);
            $endParts = explode('-', $data['end_date']);
            
            $startDate = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
            $endDate = $endParts[2] . '-' . $endParts[1] . '-' . $endParts[0];
            
            $dateRange = " AND aj.entry_date >= '{$startDate}' AND aj.entry_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        // Get all journal entries for this vendor
        $sql = "SELECT 
                    ac.acc_name,
                    aj.*,
                    vend.vendor_name,
                    vend.vendor_mobile
                FROM account_journal aj
                LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
                LEFT JOIN vendor vend ON (vend.vendor_acc_id = aj.acc_id)
                WHERE aj.acc_id = '{$vendorAccId}' {$dateRange}
                ORDER BY aj.journal_id ASC";

        $results = DB::select($sql);
        $registerAccounts = [];

        foreach ($results as $result) {
            // Get corresponding account entry
            $sql2 = "SELECT ac.acc_name, aj.*
                     FROM account_journal aj
                     LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
                     WHERE aj.acc_id != {$result->acc_id} AND aj.ref_id = {$result->ref_id}
                     ORDER BY aj.journal_id ASC";

            $aresultArray = DB::select($sql2);
            $aresult = !empty($aresultArray) ? $aresultArray[0] : null;

            $amount = floatval($result->journal_amount);
            if ($result->type == "P_DIS") {
                $amount = -1 * $amount;
            }

            $registerAccounts[] = (object)[
                'journal_id' => $aresult->journal_id ?? null,
                'acc_name' => $aresult->acc_name ?? '',
                'acc_id' => $aresult->acc_id ?? '',
                'description' => $aresult->journal_details ?? '',
                'vendor_name' => $result->vendor_name,
                'journal_type' => $result->type,
                'ref_id' => $result->ref_id,
                'num' => $result->inv_id,
                'entry_date' => $result->entry_date,
                'journal_amount' => $amount
            ];
        }

        return collect($registerAccounts);
    }

    /**
     * Get previous vendor balance (before start date)
     */
    private function getPreviousVendorBalance(array $data)
    {
        // Get vendor account ID
        $sql = "SELECT * FROM vendor WHERE vendor_id = {$data['vendor_id']}";
        $result = DB::select($sql);
        
        if (empty($result)) {
            return ['pre_total' => 0];
        }

        $vendorAccId = $result[0]->vendor_acc_id;

        // Date range filter (before start date)
        $dateRange = '';
        if (isset($data['start_date']) && !empty($data['start_date'])) {
            $startParts = explode('-', $data['start_date']);
            $startDate = $startParts[2] . '-' . $startParts[1] . '-' . $startParts[0];
            
            $dateRange = " AND aj.entry_date < '{$startDate}'";
        }

        $sql = "SELECT 
                    SUM(aj.journal_amount) AS pre_total
                FROM account_journal aj
                WHERE aj.acc_id = {$vendorAccId} 
                    AND aj.type != 'PO_RET_A'
                    {$dateRange}";

        $result = DB::select($sql);
        
        return !empty($result) ? (array)$result[0] : ['pre_total' => 0];
    }
}