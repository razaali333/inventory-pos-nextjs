<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class AccountPayableController extends Controller
{
    /**
     * Generate Account Payable Report
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getAccountPayable(Request $request): JsonResponse
    {
        $request->validate([
            'start_date' => 'nullable|string',
            'end_date' => 'required|string',
            'vendor_id' => 'nullable|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => '43',
            'report_name' => 'Account Payable',
            'start_date' => $postData['start_date'] ?? '',
            'end_date' => $postData['end_date'],
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        $reportLines = $this->getAccountPayableData($postData);
        
        $totalAmount = 0;
        $sno = 1;

        foreach ($reportLines as $result) {
            // Get vendor opening balance
            $openingBalance = $this->getVendorOpeningBalance($result->vendor_acc_id);
            
            // Get bill payable (credit and debit)
            $amount = $this->getBillPayable($result->vendor_acc_id, $postData);
            
            $amountCredit = $amount['credit'] * -1;
            $amountDebit = $amount['debit'];
            
            $total = $openingBalance + $amountCredit;
            $amountBalance = $total - $amountDebit;
            
            // Only add if balance is not zero
            if ($amountBalance != 0) {
                $report['records'][] = [
                    'sno' => $sno,
                    'vendor_id' => $this->getNo('VENDOR', $result->vendor_id),
                    'vendor_name' => $result->vendor_name,
                    'amount' => number_format($amountBalance, 2, '.', ''),
                    'is_type' => 'entry'
                ];
                
                $totalAmount += $amountBalance;
                $sno++;
            }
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
     * Get account payable data from database
     *
     * @param array $data
     * @return \Illuminate\Support\Collection
     */
    private function getAccountPayableData(array $data)
    {
        $dateRange = 'vendor_id > 0';
        
        $query = DB::table('vendor')
            ->select('*')
            ->whereRaw($dateRange);

        // Add vendor filter
        if (isset($data['vendor_id']) && $data['vendor_id'] != '-1' && $data['vendor_id'] != 'All') {
            $query->where('vendor_id', $data['vendor_id']);
        }

        return $query->get();
    }

    /**
     * Get vendor opening balance
     *
     * @param int $accId
     * @return float
     */
    private function getVendorOpeningBalance(int $accId): float
    {
        DB::statement("SET SQL_BIG_SELECTS=1");
        
        $result = DB::table('account_journal')
            ->selectRaw('SUM(-1 * journal_amount) AS opening_balance')
            ->where('acc_id', $accId)
            ->where('type', 'VEND_OB')
            ->first();
        
        return $result->opening_balance ?? 0;
    }

    /**
     * Get bill payable (credit and debit amounts)
     *
     * @param int $vendorAccId
     * @param array $data
     * @return array
     */
    private function getBillPayable(int $vendorAccId, array $data): array
    {
        $dateRange = '';
        
        // Add date range filter
        if (isset($data['end_date']) && !empty($data['end_date'])) {
            $endDate = $data['end_date'];
            // Convert d-m-Y to Y-m-d for database query
            $parts = explode('-', $endDate);
            if (count($parts) === 3) {
                $endDate = $parts[2] . '-' . $parts[1] . '-' . $parts[0];
            }
            $dateRange = " AND entry_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        // Get credit amount (type = 'P')
        $creditQuery = DB::select(
            "SELECT SUM(journal_amount) as amount FROM account_journal 
             WHERE acc_id = ? AND type = 'P' {$dateRange}",
            [$vendorAccId]
        );
        $resultCredit = $creditQuery[0]->amount ?? 0;

        // Get debit amount (types: P_DIS, PO_RET, VENDOR_PAY)
        $debitQuery = DB::select(
            "SELECT SUM(journal_amount) as amount FROM account_journal 
             WHERE acc_id = ? AND type IN('P_DIS', 'PO_RET', 'VENDOR_PAY') {$dateRange}",
            [$vendorAccId]
        );
        $resultDebit = $debitQuery[0]->amount ?? 0;

        return [
            'credit' => $resultCredit,
            'debit' => $resultDebit
        ];
    }

    /**
     * Generate formatted vendor number
     *
     * @param string $prefix
     * @param int $id
     * @return string
     */
    private function getNo(string $prefix, int $id): string
    {
        $customNo = '';
        
        if ($id > 0) {
            $id = str_pad($id, 4, '0', STR_PAD_LEFT);
            $customNo = $prefix . $id;
        }

        return $customNo;
    }
}