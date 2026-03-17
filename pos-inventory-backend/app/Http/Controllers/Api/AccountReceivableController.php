<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class AccountReceivableController extends Controller
{
    /**
     * Generate Account Receivable Report
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getAccountReceivable(Request $request): JsonResponse
    {
        // Enable query logging for debugging
        DB::enableQueryLog();

        $request->validate([
            'start_date' => 'nullable|string',
            'end_date' => 'required|string',
            'over_limit_detail' => 'nullable|string',
            'last_payment' => 'nullable|string',
            'customer_id' => 'nullable|string',
            'customer_type' => 'nullable|string',
            'customer_region' => 'nullable|string',
            'below_zero_price' => 'nullable|string',
            'non_collected_customer' => 'nullable|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => '42',
            'report_name' => 'Account Receivable',
            'start_date' => $postData['start_date'] ?? '',
            'end_date' => $postData['end_date'],
            'over_limit' => $postData['over_limit_detail'] ?? '0',
            'last_payment' => $postData['last_payment'] ?? '0',
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => [],
            'debug_queries' => [], // Add queries to response for debugging
        ];

        $reportLines = $this->getAccountReceivableData($postData);
        $totalAmount = 0;
        $totalPaid = 0;
        $group = '';
        $groupAmount = 0;
        $groupPaid = 0;
        $sno = 1;
        $catno = 1;
        $category1 = '';

        foreach ($reportLines as $result) {
            // Check if group changed
            if ($group != $result->group_name) {
                // Add group total for previous group
                if ($groupAmount != 0) {
                    $report['records'][] = [
                        'cat_num' => $catno,
                        'cat_total' => 'Total ' . $group,
                        'cat_amount' => number_format($groupAmount, 2, '.', ''),
                        'catLast_amount' => number_format($groupPaid, 2, '.', ''),
                        'is_type' => 'cat_total',
                    ];

                    $groupAmount = 0;
                    $groupPaid = 0;
                    $catno++;
                }

                $group = $result->group_name;
                $category1 = '';
            }

            // Add category header if changed
            if ($category1 != $result->group_name) {
                $category1 = $result->group_name;

                $report['records'][] = [
                    'category_id' => $result->cust_group_id, // Added for CodeIgniter compatibility
                    'category_name' => $category1,
                    'is_type' => 'category',
                ];
            }

            // Get customer balance
            $amount = $this->getBalance($result->cust_acc_id, $postData);
            
            // Apply below_zero_price and CustBelowZero logic
            $below = false;
            if (isset($postData['below_zero_price']) && $postData['below_zero_price'] == '0') {
                if (isset($postData['CustBelowZero']) && $postData['CustBelowZero'] == '0') {
                    $below = $amount != 0;
                } else {
                    $below = $amount > 6; // CodeIgniter uses 6 as threshold
                }
            } else {
                $below = $amount != 0;
            }

            if ($below) {
                // Get last payment details
                $lastPayment = $this->getLastPayment($result->cust_acc_id, $postData);
                $last = -1 * $lastPayment['amount'];

                // Format last payment date
                $orderDate = '';
                if ($lastPayment['date'] != 0 && $lastPayment['date'] != null) {
                    $orderDate = date('d-m-y', strtotime($lastPayment['date']));
                }

                // Determine if over credit limit (yellow highlight)
                $color = '';
                $class = '';
                if ($result->cust_credit_limit < $amount && $result->cust_credit_limit != 0) {
                    $color = 'background-color:yellow';
                    $class = 'color';
                }

                // Add customer entry
                $report['records'][] = [
                    'sno' => $sno,
                    'cust_id' => $this->getNo('CUST', $result->cust_id),
                    'cust_name' => $result->cust_name,
                    'cust_mobile' => $result->cust_mobile,
                    'cust_limit' => $result->cust_credit_limit,
                    'cust_type' => $result->type_name,
                    'amount' => number_format($amount, 2, '.', ''),
                    'last_payment' => number_format($last, 2, '.', ''),
                    'last_date' => $orderDate,
                    'color' => $color,
                    'class' => $class,
                    'is_type' => 'entry',
                ];

                $groupAmount += $amount;
                $groupPaid += $last;
                $totalAmount += $amount;
                $totalPaid += $last;
                $sno++;
            }
        }

        // Add final group total
        if ($groupAmount != 0) {
            $report['records'][] = [
                'cat_num' => $catno,
                'cat_total' => 'Total ' . $group,
                'cat_amount' => number_format($groupAmount, 2, '.', ''),
                'catLast_amount' => number_format($groupPaid, 2, '.', ''),
                'is_type' => 'cat_total',
            ];
        }

        // Add grand total
        $report['records'][] = [
            'total' => 'Total',
            'total_amount' => number_format($totalAmount, 2, '.', ''),
            'totalLast_amount' => number_format($totalPaid, 2, '.', ''),
            'is_type' => 'total',
        ];

        // Add query log to response for debugging
        $report['debug_queries'] = DB::getQueryLog();

        return response()->json($report);
    }

    /**
     * Get account receivable data from database
     *
     * @param array $data
     * @param bool $walkInCustomer
     * @param bool $custStatus
     * @return \Illuminate\Support\Collection
     */
    private function getAccountReceivableData(
        array $data,
        bool $walkInCustomer = false,
        bool $custStatus = false
    ) {
        $dateRange = '1 = 1';
        
        if (!$walkInCustomer) {
            $dateRange = 'cust.cust_id > 0';
        }

        if ($custStatus) {
            $dateRange .= ' AND cust.cust_status = 1';
        }

        $query = DB::table('customer as cust')
            ->join('customer_groups as cgroup', 'cust.cust_group_id', '=', 'cgroup.id')
            ->join('customer_types as ctype', 'cust.cust_type_id', '=', 'ctype.id')
            ->join('account_chart as acc_Chart', 'cust.cust_acc_id', '=', 'acc_Chart.acc_id')
            ->select(
                'cust.cust_id as cust_id',
                'cust.cust_name as cust_name',
                'cust.cust_mobile as cust_mobile',
                'cust.cust_type_id',
                'cust.cust_group_id',
                'cust.cust_acc_id',
                'cgroup.cust_group_name as group_name',
                'ctype.cust_type_name as type_name',
                'acc_Chart.opening_balance as opening_balance',
                'cust.cust_credit_limit as cust_credit_limit',
                'cust.order_no' // Added for CodeIgniter compatibility
            )
            ->whereRaw($dateRange);

        // Add customer filter
        if (isset($data['customer_id']) && $data['customer_id'] != '-1' && $data['customer_id'] != 'All') {
            $query->where('cust.cust_id', $data['customer_id']);
        }

        // Add customer type filter
        if (isset($data['customer_type']) && $data['customer_type'] != '-1') {
            $query->where('cust.cust_type_id', $data['customer_type']);
        }

        // Add customer region/group filter
        if (isset($data['customer_region']) && $data['customer_region'] != '-1') {
            $query->where('cust.cust_group_id', $data['customer_region']);
            $query->orderBy('cust.cust_group_id')
                  ->orderBy('cust.cust_name')
                  ->orderBy('cust.order_no'); // Added for CodeIgniter compatibility
        } else {
            $query->orderBy('cust.cust_group_id')
                  ->orderBy('cust.cust_name');
        }

        return $query->get();
    }

    /**
     * Get customer account balance
     *
     * @param int $custAccId
     * @param array $data
     * @return float
     */
    private function getBalance(int $custAccId, array $data): float
    {
        $query = DB::table('account_journal')
            ->where('acc_id', $custAccId);

        // Add date range filter
        if (isset($data['end_date']) && !empty($data['end_date'])) {
            $endDate = $data['end_date'];
            // Convert d-m-Y to Y-m-d for database query
            $parts = explode('-', $endDate);
            if (count($parts) === 3) {
                $endDate = $parts[2] . '-' . $parts[1] . '-' . $parts[0];
            }
            $query->whereRaw("entry_date < DATE_ADD(?, INTERVAL 1 DAY)", [$endDate]);
        }

        $result = $query->sum('journal_amount');
        
        return $result ?? 0;
    }

    /**
     * Get last payment details for customer
     *
     * @param int $custAccId
     * @param array $data
     * @return array
     */
    private function getLastPayment(int $custAccId, array $data): array
    {
        $result = DB::table('account_journal')
            ->where('acc_id', $custAccId)
            ->where('type', 'CUST_PAYME')
            ->orderBy('journal_id', 'DESC')
            ->select('journal_amount as amount', 'entry_date')
            ->first();

        return [
            'amount' => $result->amount ?? 0,
            'date' => $result->entry_date ?? null,
        ];
    }

    /**
     * Generate formatted customer number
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