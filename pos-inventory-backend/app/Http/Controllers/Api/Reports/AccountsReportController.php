<?php

namespace App\Http\Controllers\Api\Reports;

use App\Http\Controllers\Controller;
use App\Http\Requests\BalanceSheetRequest;
use App\Services\Reports\AccountsReportService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;

class AccountsReportController extends Controller
{
    public function __construct(private AccountsReportService $service)
    {
    }

    public function balanceSheet(BalanceSheetRequest $request): JsonResponse
    {
        $reportName = $request->input('report_name', 'Balance Sheet');
        // Convert dd-mm-YYYY -> Carbon date end-of-day
        $end = Carbon::createFromFormat('d-m-Y', $request->end_date)->endOfDay();

        // Pull the raw buckets (assets / liabilities / equity / net income)
        $assets        = $this->service->getAssets($end);
        $liabilities   = $this->service->getLiabilities($end);
        $equities      = $this->service->getEquity($end);
        $netIncome     = $this->service->getNetIncome($end);

        // Build the same shape you showed
        $report = [
            'report_id'    => '1',
            'report_name'  => $reportName,
            'end_date'     => $request->end_date,                    // keep dd-mm-YYYY for display
            'company_name' => config('app.name'),                    // or config('company.owner') if you have it
            'records'      => [],
        ];

        // ===== ASSETS =====
        $report['records'][] = ['title' => 'ASSETS', 'is_type' => 'head_asset'];

        $totalAssets = 0.0;
        $totalCurrentAssets = 0.0;
        $accReceivable = 0.0;
        $receivableLoans = 0.0;

        if (count($assets) > 0) {
            $report['records'][] = ['title' => 'Current Assets', 'is_type' => 'current_asset'];
            $report['records'][] = ['title' => 'Other Current Assets', 'is_type' => 'other_asset'];

            foreach ($assets as $row) {
                // Handle special types same as your legacy code
                if ((int)$row['type_id'] === 1) {                 // Accounts Receivable
                    $accReceivable += $row['amount'];
                } elseif ((int)$row['type_id'] === 14) {          // Receivable Loans
                    $receivableLoans += $row['amount'];
                } else {
                    $report['records'][] = [
                        'title'   => $row['account_name'],
                        'amount'  => number_format($row['amount'], 2, '.', ','),
                        'is_type' => 'asset',
                    ];
                }
                $totalCurrentAssets += $row['amount'];
                $totalAssets        += $row['amount'];
            }

            if ($accReceivable != 0) {
                $report['records'][] = [
                    'title'   => 'Account Receivable',
                    'amount'  => number_format($accReceivable, 2, '.', ','),
                    'is_type' => 'asset',
                ];
            }
            if ($receivableLoans != 0) {
                $report['records'][] = [
                    'title'   => 'Receivable Loans',
                    'amount'  => number_format($receivableLoans, 2, '.', ','),
                    'is_type' => 'asset',
                ];
            }

            $report['records'][] = [
                'title'   => 'Total Current Assets',
                'amount'  => number_format($totalCurrentAssets, 2, '.', ','),
                'is_type' => 'total_cur_asset',
            ];
        }

        $report['records'][] = [
            'title'   => 'TOTAL ASSETS',
            'amount'  => number_format($totalAssets, 2, '.', ','),
            'is_type' => 'total_asset',
        ];

        // ===== LIABILITIES & EQUITY =====
        $report['records'][] = ['title' => 'LIABILITIES & EQUITY', 'is_type' => 'head_leq'];

        // LIABILITIES
        $totalLiabilities = 0.0;
        $totalCurrentLiabilities = 0.0;
        $accPayable = 0.0;
        $payableLoans = 0.0;

        if (count($liabilities) > 0) {
            $report['records'][] = ['title' => 'Liabilities', 'is_type' => 'head_l'];
            $report['records'][] = ['title' => 'Current Liabilities', 'is_type' => 'current_l'];

            foreach ($liabilities as $row) {
                if ((int)$row['type_id'] === 2) {                 // Accounts Payable
                    $accPayable += $row['amount'];
                } elseif ((int)$row['type_id'] === 15) {          // Payable Loans
                    $payableLoans += $row['amount'];
                } else {
                    $report['records'][] = [
                        'title'   => $row['account_name'],
                        'amount'  => number_format($row['amount'], 2, '.', ','),
                        'is_type' => 'liability',
                    ];
                }
                $totalCurrentLiabilities += $row['amount'];
                $totalLiabilities        += $row['amount'];
            }

            if ($accPayable != 0) {
                // Legacy shows payable as negative display
                $report['records'][] = [
                    'title'   => 'Account Payable',
                    'amount'  => number_format(-1 * $accPayable, 2, '.', ','),
                    'is_type' => 'liability',
                ];
            }
            if ($payableLoans != 0) {
                $report['records'][] = [
                    'title'   => 'Payable Loans',
                    'amount'  => number_format($payableLoans, 2, '.', ','),
                    'is_type' => 'liability',
                ];
            }

            $report['records'][] = [
                'title'   => 'Total Current Liabilities',
                'amount'  => number_format($totalCurrentLiabilities, 2, '.', ','),
                'is_type' => 'total_cur_l',
            ];
            $report['records'][] = [
                'title'   => 'Total Liabilities',
                'amount'  => number_format($totalLiabilities, 2, '.', ','),
                'is_type' => 'total_l',
            ];
        }

        // EQUITY
        $totalEquity = 0.0;
        if (count($equities) > 0) {
            $report['records'][] = ['title' => 'Equity', 'is_type' => 'head_equity'];

            foreach ($equities as $row) {
                $report['records'][] = [
                    'title'   => $row['account_name'],
                    'amount'  => number_format($row['amount'] * -1, 2, '.', ','),
                    'is_type' => 'equities',
                ];
                $totalEquity += $row['amount'];
            }
        }

        if ($netIncome != 0) {
            $report['records'][] = [
                'title'   => 'Net Income',
                'amount'  => number_format($netIncome * -1, 2, '.', ','),
                'is_type' => 'equities',
            ];
            $totalEquity += $netIncome;
        }

        if ($totalEquity != 0) {
            $report['records'][] = [
                'title'   => 'Total Equity',
                'amount'  => number_format($totalEquity * -1, 2, '.', ','),
                'is_type' => 'total_equity',
            ];
        }

        $totalLE = $totalEquity + $totalLiabilities;
        $report['records'][] = [
            'title'   => 'TOTAL LIABILITIES & EQUITY',
            'amount'  => number_format($totalLE * -1, 2, '.', ','),
            'is_type' => 'total_le',
        ];

        return response()->json($report);
    }
}
