<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class ExpenseReportController extends Controller
{
    /**
     * Generate Expense Report
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getExpenseReport(Request $request): JsonResponse
    {
        $request->validate([
            'start_date' => 'required|string',
            'end_date' => 'required|string',
            'report_expense_combo' => 'nullable|string',
            'print_category_report' => 'nullable|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => '47',
            'report_name' => 'Expenses',
            'print_category_report' => $postData['print_category_report'] ?? '0',
            'start_date' => $postData['start_date'],
            'end_date' => $postData['end_date'],
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        $reportLines = $this->getExpenses($postData);
        
        $netTotalExpenses = 0;
        $totalExpenses = 0;
        $accountName = '';
        $sno = 1;

        foreach ($reportLines as $result) {
            // Check if account name changed
            if ($accountName != $result->account_name) {
                // Add total for previous account
                if ($totalExpenses != 0) {
                    $report['records'][] = [
                        'title' => 'Total ' . $accountName,
                        'amount' => number_format($totalExpenses, 2, '.', ''),
                        'is_type' => 'total_expenses'
                    ];
                    $totalExpenses = 0;
                }

                // Add account name header if showing details
                if ($postData['print_category_report'] == '0') {
                    $report['records'][] = [
                        'acc_name' => $result->account_name,
                        'is_type' => 'account_name'
                    ];
                }
            }

            $accountName = $result->account_name;
            $amount = $result->amount < 0 ? $result->amount * -1 : $result->amount;

            // Add expense detail if showing details
            if ($postData['print_category_report'] == '0') {
                $report['records'][] = [
                    'sno' => $sno,
                    'account_title' => $result->account_name,
                    'account_date' => $result->date,
                    'account_des' => $result->journal_details,
                    'account_type' => $this->getAccountType($result->ref_id),
                    'account_amount' => number_format($amount, 2, '.', ','),
                    'is_type' => 'expense'
                ];
            }

            $sno++;
            $totalExpenses += $amount;
            $netTotalExpenses += $amount;
        }

        // Add final account total
        if ($totalExpenses != 0) {
            $report['records'][] = [
                'title' => 'Total ' . $accountName,
                'amount' => number_format($totalExpenses, 2, '.', ''),
                'is_type' => 'total_expenses'
            ];
        }

        // Add grand total
        $report['records'][] = [
            'title' => 'Total Expenses',
            'amount' => number_format($netTotalExpenses, 2, '.', ''),
            'is_type' => 'net_total_expenses'
        ];

        return response()->json($report);
    }

    /**
     * Get expenses from database
     *
     * @param array $data
     * @return \Illuminate\Support\Collection
     */
    private function getExpenses(array $data)
    {
        $dateRange = '';
        $reportExpenseCombo = '';

        // Add date range filter
        if (isset($data['start_date']) && !empty($data['start_date'])) {
            $startDate = $data['start_date'];
            // Convert d-m-Y to Y-m-d
            $parts = explode('-', $startDate);
            if (count($parts) === 3) {
                $startDate = $parts[2] . '-' . $parts[1] . '-' . $parts[0];
            }
            $dateRange .= "AND j.entry_date > '{$startDate}' ";
        }

        if (isset($data['end_date']) && !empty($data['end_date'])) {
            $endDate = $data['end_date'];
            // Convert d-m-Y to Y-m-d
            $parts = explode('-', $endDate);
            if (count($parts) === 3) {
                $endDate = $parts[2] . '-' . $parts[1] . '-' . $parts[0];
            }
            $dateRange .= " AND j.entry_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        // Add expense account filter
        if (isset($data['report_expense_combo']) && $data['report_expense_combo'] != '-1') {
            $reportExpenseCombo = " AND acc.acc_id = '{$data['report_expense_combo']}'";
        }

        $query = "SELECT 
                    acc.acc_id as acc_id, 
                    j.journal_amount AS amount, 
                    j.journal_details as journal_details, 
                    j.entry_date as date, 
                    j.ref_id as ref_id, 
                    acc.acc_name as account_name
                FROM account_journal AS j
                LEFT JOIN account_chart acc ON (acc.acc_id = j.acc_id)
                LEFT JOIN account_type acc_type ON (acc_type.acc_type_id = acc.acc_type_id)
                WHERE acc_type.acc_type_id = '5' 
                  AND acc.acc_id != 9 
                  AND acc.acc_id != '10' 
                  {$reportExpenseCombo} 
                  {$dateRange}
                ORDER BY acc.acc_id";

        $result = DB::select($query);
        
        return collect($result);
    }

    /**
     * Get account type from journal entry
     *
     * @param string $refId
     * @return string
     */
    private function getAccountType(string $refId): string
    {
        $result = DB::table('account_journal as j')
            ->join('account_chart as acc', 'acc.acc_id', '=', 'j.acc_id')
            ->select('acc.acc_name as account_name')
            ->where('j.ref_id', $refId)
            ->where('j.journal_amount', '<', 0)
            ->first();

        return $result->account_name ?? '';
    }
}