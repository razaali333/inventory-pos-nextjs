<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
class TrialBalanceController extends Controller
{
    /**
     * Generate Trial Balance Report
     * 
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function getTrailBalance(Request $request)
    {
        if ($request->isMethod('post')) {
            $validated = $request->validate([
                'report_name' => 'required|string',
                'end_date' => 'required|string', // Format: DD-MM-YYYY
            ]);

            $report = [
                'report_id' => '1',
                'report_name' => $validated['report_name'],
                'end_date' => $validated['end_date'],
                'company_name' => config('app.company_name', 'Your Company'),
                'trail' => []
            ];

            // Convert DD-MM-YYYY to YYYY-MM-DD for database query
            $endDate = $this->convertDateFormat($validated['end_date']);

            // Get all accounts with their debit/credit balances
            $results = $this->getTrailData(['end_date' => $endDate]);

            $adjustAmountDebit = 0;
            $adjustAmountCredit = 0;
            $accPayableName = $this->getTypeName(7); // Account Payable type name

            foreach ($results as $result) {
                // Only include accounts with non-zero balances
                if ($result['debit'] != 0 || $result['credit'] != 0) {
                    $balance = $result['debit'] - $result['credit'];

                    $debit = 0;
                    $credit = 0;
                    $debitText = '';
                    $creditText = '';

                    // Determine if balance is debit or credit
                    if ($balance > 0) {
                        $debit = $balance;
                        $debitText = $debit != 0 ? number_format($debit, 2, '.', '') : '';
                    } else {
                        $credit = abs($balance);
                        $creditText = $credit != 0 ? number_format($credit, 2, '.', '') : '';
                    }

                    // Show 0.00 for zero balances
                    if ($balance == 0) {
                        $debitText = number_format(0, 2, '.', '');
                    }

                    $accType = $result['acc_type'];

                    // Special handling for account payable
                    if ($result['acc_type_id'] == 6 && $credit > 0) {
                        $accType = $accPayableName;
                    }

                    // Special handling for sales return (acc_id = 5)
                    if ($result['acc_id'] == 5 && $credit > 0) {
                        $accName = $this->getSaleReturnValue(11);
                        $creditText = number_format($credit - $accName, 2, '.', '');
                    }

                    // Handle adjustment accounts (type 2)
                    if ($result['_acc_type'] == 2) {
                        $balanceAmount = $result['debit_amount'] - $result['credit_amount'];
                        
                        if ($balanceAmount == 0) {
                            if ($debit > 0) {
                                $adjustAmountDebit += $debit;
                                $debit = 0;
                                $debitText = '';
                            } elseif ($credit > 0) {
                                $adjustAmountCredit += $credit;
                                $credit = 0;
                                $creditText = '';
                            }
                        }
                    }

                    $report['trail'][] = [
                        'id' => $result['acc_id'],
                        'account_name' => $this->replace($result['acc_name']),
                        'is_type' => $accType,
                        'debit' => $debitText,
                        'credit' => $creditText
                    ];
                }
            }

            // Add adjustment row if needed
            if ($adjustAmountDebit != 0 || $adjustAmountCredit != 0) {
                $bal = $adjustAmountDebit - $adjustAmountCredit;
                $adjDebit = $bal > 0 ? $bal : 0;
                $adjCredit = $bal < 0 ? abs($bal) : 0;

                $report['trail'][] = [
                    'id' => '-1',
                    'account_name' => 'Adjustments',
                    'is_type' => 'Amanat Adjustment',
                    'debit' => number_format($adjDebit, 2, '.', ''),
                    'credit' => number_format($adjCredit, 2, '.', '')
                ];
            }

            // Calculate totals
            $totalDebit = 0;
            $totalCredit = 0;
            foreach ($report['trail'] as $item) {
                if (!empty($item['debit'])) {
                    $totalDebit += floatval(str_replace(',', '', $item['debit']));
                }
                if (!empty($item['credit'])) {
                    $totalCredit += floatval(str_replace(',', '', $item['credit']));
                }
            }

            $report['trail'][] = [
                'id' => 'total',
                'account_name' => 'Total',
                'is_type' => 'total',
                'debit' => number_format($totalDebit, 2, '.', ''),
                'credit' => number_format($totalCredit, 2, '.', '')
            ];

            return response()->json($report);
        }

        return response()->json(['error' => 'Invalid request method'], 405);
    }

    /**
     * Get trail balance data
     * 
     * @param array $data
     * @return array
     */
    protected function getTrailData($data)
    {
        $sql = "SELECT at.acc_type_id, at.acc_type_name, ah.acc_head_title, ac.* 
                FROM account_chart ac
                LEFT JOIN account_type at ON ac.acc_type_id = at.acc_type_id
                LEFT JOIN account_heads ah ON ah.acc_head_id = at.head_id
                WHERE ac.acc_type < 51 
                ORDER BY at.head_id ASC";

        $results = DB::select($sql);
        $ledgerAccounts = [];

        foreach ($results as $result) {
            $debitSum = $this->getDebitCredit($result->acc_id, 'd', $data);
            $creditSum = $this->getDebitCredit($result->acc_id, 'c', $data);

            $ledgerAccounts[] = [
                'acc_id' => $result->acc_id,
                'acc_head' => $result->acc_head_title,
                '_acc_type' => $result->acc_type,
                'acc_type' => $result->acc_type_name,
                'acc_type_id' => $result->acc_type_id,
                'acc_name' => $result->acc_name,
                'debit' => $debitSum['sum'] ?? 0,
                'credit' => ($creditSum['sum'] ?? 0) * -1,
                'debit_amount' => $debitSum['amount'] ?? 0,
                'credit_amount' => ($creditSum['amount'] ?? 0) * -1
            ];
        }

        return $ledgerAccounts;
    }

    /**
     * Get debit or credit sum for an account
     * 
     * @param int $accId
     * @param string $type ('d' for debit, 'c' for credit)
     * @param array $data
     * @return array
     */
    protected function getDebitCredit($accId, $type, $data)
    {
        $dateCondition = '';
        if (isset($data['end_date'])) {
            $dateCondition = "AND entry_date <= '{$data['end_date']}'";
        }

        $multiplier = $type === 'd' ? 1 : -1;

        $query = DB::selectOne("
            SELECT 
                SUM(journal_amount * currency_rate) as sum,
                SUM(journal_amount) as amount
            FROM account_journal
            WHERE acc_id = ? 
            AND journal_amount * ? > 0
            {$dateCondition}
        ", [$accId, $multiplier]);

        return [
            'sum' => $query->sum ?? null,
            'amount' => $query->amount ?? null
        ];
    }

    /**
     * Get account type name by ID
     * 
     * @param int $id
     * @return string
     */
    protected function getTypeName($id)
    {
        $result = DB::table('account_type')
            ->where('acc_type_id', $id)
            ->first();

        return $result->acc_type_name ?? '';
    }

    /**
     * Get sales return value
     * 
     * @param int $id
     * @return float
     */
    protected function getSaleReturnValue($id)
    {
        $result = DB::table('account_journal')
            ->where('acc_id', $id)
            ->selectRaw('SUM(journal_amount * currency_rate) as sum')
            ->first();

        return $result->sum ?? 0;
    }

    /**
     * Convert date from DD-MM-YYYY to YYYY-MM-DD
     * 
     * @param string $date
     * @return string
     */
    protected function convertDateFormat($date)
    {
        $parts = explode('-', $date);
        if (count($parts) === 3) {
            return "{$parts[2]}-{$parts[1]}-{$parts[0]}";
        }
        return $date;
    }

    /**
     * Replace special characters in account names
     * 
     * @param string $text
     * @return string
     */
    protected function replace($text)
    {
        // Add any special character replacements here
        return trim($text);
    }
}