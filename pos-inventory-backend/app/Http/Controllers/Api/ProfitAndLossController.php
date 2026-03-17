<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProfitAndLossController extends Controller
{
    /**
     * Generate Profit & Loss Report
     * 
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function getProfitAndLoss(Request $request)
    {
        if ($request->isMethod('post')) {
            $validated = $request->validate([
                'report_name' => 'required|string',
                'start_date' => 'required|string', // Format: DD-MM-YYYY
                'end_date' => 'required|string',   // Format: DD-MM-YYYY
            ]);

            $report = [
                'report_id' => '1',
                'report_name' => $validated['report_name'],
                'start_date' => $validated['start_date'],
                'end_date' => $validated['end_date'],
                'company_name' => config('app.company_name', 'Your Company'),
                'records' => []
            ];

            // Convert dates from DD-MM-YYYY to YYYY-MM-DD
            $data = [
                'start_date' => $this->convertDateFormat($validated['start_date']),
                'end_date' => $this->convertDateFormat($validated['end_date'])
            ];

            $totalIncome = 0;
            $totalCurIncome = 0;

            // ==================== INCOME SECTION ====================
            $reportLinesIncome = $this->getIncome($data);
            $reportLinesExp = $this->getExpense($data);

            $report['records'][] = [
                'title' => 'INCOME',
                'is_type' => 'head_income'
            ];

            // Add income items
            foreach ($reportLinesIncome as $result) {
                $report['records'][] = [
                    'title' => $result->account_name,
                    'amount' => number_format($result->amount, 2, '.', ','),
                    'is_type' => 'income'
                ];
                $totalCurIncome += $result->amount;
            }

            // Add Sale Discount (from expenses, account_id = 10)
            foreach ($reportLinesExp as $result) {
                if ($result->account_id == "10") {
                    $amount = $result->amount;
                    $report['records'][] = [
                        'title' => 'Sale Discount',
                        'amount' => number_format(-1 * $amount, 2, '.', ','),
                        'is_type' => 'expense'
                    ];
                    $totalCurIncome -= $result->amount;
                }
            }

            $report['records'][] = [
                'title' => 'Total Income',
                'amount' => number_format($totalCurIncome, 2, '.', ','),
                'is_type' => 'total_cur_income'
            ];

            // ==================== COST OF GOODS SOLD SECTION ====================
            $reportLinesCogs = $this->getCogs($data);
            $reportLinesCogsReturn = $this->getCogsReturn($data);

            $totalCogs = 0;
            $tCogs = 0;
            $tCogsReturn = 0;
            $cogsReturn = 0;

            foreach ($reportLinesCogs as $result) {
                $tCogs += $result->amount;
            }

            foreach ($reportLinesCogsReturn as $result) {
                $cogsReturn = $result->amount;
                $tCogsReturn -= $cogsReturn;
            }

            $saleReturnAmount = 0;
            if (count($reportLinesCogs) > 0 && $tCogs != 0) {
                $report['records'][] = [
                    'title' => 'Cost of goods Sold',
                    'is_type' => 'head_cogs'
                ];

                foreach ($reportLinesCogs as $result) {
                    $report['records'][] = [
                        'title' => $result->account_name,
                        'amount' => number_format($result->amount, 2, '.', ','),
                        'is_type' => 'cogs'
                    ];
                    $totalCogs += $result->amount;
                }

                foreach ($reportLinesCogsReturn as $result) {
                    $saleReturnAmount = $result->amount;
                    $report['records'][] = [
                        'title' => 'Cost Of Sale Return',
                        'amount' => number_format($saleReturnAmount, 2, '.', ','),
                        'is_type' => 'cogs'
                    ];
                }

                $report['records'][] = [
                    'title' => 'Total Cost of goods Sold',
                    'amount' => number_format($totalCogs + (-$tCogsReturn), 2, '.', ','),
                    'is_type' => 'total_cogs'
                ];
            }

            // ==================== GROSS PROFIT ====================
            $totalIncome = $totalCurIncome - ($totalCogs + (-$tCogsReturn));

            $report['records'][] = [
                'title' => 'Total Gross Profit',
                'amount' => number_format($totalIncome, 2, '.', ','),
                'is_type' => 'total_income'
            ];

            // ==================== EXPENSE SECTION ====================
            $report['records'][] = [
                'title' => 'EXPENSE',
                'is_type' => 'head_expense'
            ];

            $totalCurExpense = 0;
            $totalExpense = 0;

            foreach ($reportLinesExp as $result) {
                if ($result->account_id != "10") {
                    $amount = $result->amount < 0 ? $result->amount * -1 : $result->amount;
                    $report['records'][] = [
                        'title' => $result->account_name,
                        'amount' => number_format($amount, 2, '.', ','),
                        'is_type' => 'expense'
                    ];
                    $totalCurExpense += $amount;
                    $totalExpense += $amount;
                }
            }

            $report['records'][] = [
                'title' => 'Total Expense',
                'amount' => number_format($totalExpense, 2, '.', ','),
                'is_type' => 'total_expense'
            ];

            // ==================== NET INCOME ====================
            $report['records'][] = [
                'title' => 'Net Income',
                'amount' => number_format($totalIncome - $totalExpense, 2, '.', ','),
                'is_type' => 'net_income'
            ];

            return response()->json($report);
        }

        return response()->json(['error' => 'Invalid request method'], 405);
    }

    /**
     * Get income accounts (acc_type_id = 4)
     * 
     * @param array $data
     * @return array
     */
    protected function getIncome($data)
    {
        $dateRange = $this->buildDateRange($data);

        $query = "SELECT SUM(j.journal_amount) * -1 AS amount, 
                         acc.acc_name as account_name,
                         acc.acc_id
                  FROM account_journal AS j
                  LEFT JOIN account_chart acc ON acc.acc_id = j.acc_id
                  LEFT JOIN account_type acc_type ON acc_type.acc_type_id = acc.acc_type_id
                  WHERE acc_type.acc_type_id = '4' 
                    AND acc.acc_id != 8 
                    {$dateRange}
                  GROUP BY acc.acc_id, acc.acc_name";

        return DB::select($query);
    }

    /**
     * Get expense accounts (acc_type_id = 5)
     * 
     * @param array $data
     * @return array
     */
    protected function getExpense($data)
    {
        $dateRange = $this->buildDateRange($data);

        $query = "SELECT SUM(j.journal_amount) AS amount, 
                         acc.acc_name as account_name, 
                         acc.acc_id as account_id
                  FROM account_journal AS j
                  LEFT JOIN account_chart acc ON acc.acc_id = j.acc_id
                  LEFT JOIN account_type acc_type ON acc_type.acc_type_id = acc.acc_type_id
                  WHERE acc_type.acc_type_id = '5' 
                    AND acc.acc_id != 9 
                    {$dateRange}
                  GROUP BY acc.acc_id, acc.acc_name";

        return DB::select($query);
    }

    /**
     * Get Cost of Goods Sold (acc_type_id = 7)
     * 
     * @param array $data
     * @return array
     */
    protected function getCogs($data)
    {
        $dateRange = $this->buildDateRange($data, true);

        $query = "SELECT SUM(j.journal_amount) AS amount, 
                         acc.acc_name as account_name,
                         acc.acc_id
                  FROM account_journal AS j
                  LEFT JOIN account_chart acc ON acc.acc_id = j.acc_id
                  LEFT JOIN account_type acc_type ON acc_type.acc_type_id = acc.acc_type_id
                  WHERE acc_type.acc_type_id = '7' 
                    AND j.type IN ('S', 'POS', 'PO_RET_A')
                    {$dateRange}
                  GROUP BY acc.acc_id, acc.acc_name";

        return DB::select($query);
    }

    /**
     * Get Cost of Goods Sold Returns
     * 
     * @param array $data
     * @return array
     */
    protected function getCogsReturn($data)
    {
        $dateRange = $this->buildDateRange($data, true);

        $query = "SELECT SUM(j.journal_amount) AS amount, 
                         acc.acc_name as account_name,
                         acc.acc_id
                  FROM account_journal AS j
                  LEFT JOIN account_chart acc ON acc.acc_id = j.acc_id
                  LEFT JOIN account_type acc_type ON acc_type.acc_type_id = acc.acc_type_id
                  WHERE acc_type.acc_type_id = '7' 
                    AND j.type IN ('SALE_RET', 'POS_RET')
                    {$dateRange}
                  GROUP BY acc.acc_id, acc.acc_name";

        return DB::select($query);
    }

    /**
     * Build date range SQL clause
     * 
     * @param array $data
     * @param bool $useGreaterThan Use > instead of >= for start date
     * @return string
     */
    protected function buildDateRange($data, $useGreaterThan = false)
    {
        $dateRange = "";
        $operator = $useGreaterThan ? '>' : '>=';

        if (isset($data['start_date']) && !empty($data['start_date'])) {
            $startDate = $data['start_date'];
            $dateRange .= "AND j.entry_date {$operator} '{$startDate}' ";
        }

        if (isset($data['end_date']) && !empty($data['end_date'])) {
            $endDate = $data['end_date'];
            $dateRange .= "AND j.entry_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
        }

        return $dateRange;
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
}