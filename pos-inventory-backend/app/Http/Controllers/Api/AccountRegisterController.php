<?php

namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Services\AccountRegisterService;
use App\Services\AccountRegisterServiceExpense;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
class AccountRegisterController extends Controller
{
    public function __construct(private AccountRegisterServiceExpense $service) {}

    // GET /api/account-register?account_id=1&start_date=2025-09-01&end_date=2025-09-30
    public function index(Request $request)
    {
        ds($request->all());
        $data = $request->validate([
            'account_id' => 'required|integer',
            'start_date' => 'nullable|date',
            'end_date'   => 'nullable|date',
        ]);

        $result = $this->service->buildRegister($data);
        return response()->json($result);
    }

     /**
     * Main method to get register data based on type_id
     */
    public function getRegister(Request $request): JsonResponse
    {
        $data = $request->all();
        $accounts_array = ['register' => []];

        $typeId = $data['type_id'] ?? null;

        switch ($typeId) {
            case 1:
                $accounts_array = $this->getCustomerRegister($data);
                break;
            case 2:
                $accounts_array = $this->getVendorRegister($data);
                break;
            case 3:
                $accounts_array = $this->getCashBankRegister($data);
                break;
            case 4:
                $accounts_array = $this->getExpenseRegister($data);
                break;
        }

        return response()->json($accounts_array);
    }

    /**
     * Customer Register (type_id = 1)
     */
    private function getCustomerRegister(array $data): array
    {
        $accounts_array = ['register' => []];
        $balance = 0;
        $add_sale = 0;
        $sale_return = false;

        // Get previous balance
        $pre_row = $this->getPreviousRowCustomer($data);
        
        if ($pre_row && $pre_row->pre_total != null && $pre_row->pre_total != 0) {
            $sdate = isset($data['start_date']) ? Carbon::parse($data['start_date'])->format('d-m-Y') : "";
            
            $accounts_array['register'][] = [
                'id' => '',
                'payee' => $pre_row->cust_name,
                'acc_id' => '',
                'number' => "",
                'ref_id' => "",
                'date' => $sdate,
                'account' => '',
                'detail' => 'Previous Balance',
                'increase' => "",
                'decrease' => "",
                'balance' => $pre_row->pre_total
            ];
            $balance = $pre_row->pre_total;
        }

        // Get register list
        $results = $this->getRegisterListCustomer($data);
        $resultsCount = count($results);

        foreach ($results as $i => $result) {
            $increase = $result['journal_amount'] > 0 ? $result['journal_amount'] : 0;
            $decrease = $result['journal_amount'] < 0 ? -1 * $result['journal_amount'] : 0;
            $balance = $balance + $increase - $decrease;

            if (
                $result['num'] > 0 && 
                $i + 1 < $resultsCount && 
                $results[$i + 1]['num'] == $result['num'] && 
                (
                    ($results[$i + 1]['acc_id'] == $result['acc_id'] && 
                    ($results[$i + 1]['acc_id'] == "5" || $results[$i + 1]['acc_id'] == "11")) ||
                    $results[$i + 1]['journal_type'] == "DIS"
                )
            ) {
                if ($results[$i]['journal_type'] == "DIS") {
                    $add_sale = $add_sale - $increase;
                } else {
                    if ($increase > 0) {
                        $add_sale = $add_sale + $increase;
                    } else {
                        $add_sale = $add_sale + $decrease;
                        $sale_return = true;
                    }
                }
            } else {
                if ($sale_return == false) {
                    $increase = $increase + $add_sale;
                    $add_sale = 0;
                    if ($result['journal_type'] == "DIS") {
                        $increase = $increase - $decrease;
                        $decrease = 0;
                    }
                } else {
                    $sale_return = false;
                    $decrease = $decrease + $add_sale;
                    $add_sale = 0;
                    if ($result['journal_type'] == "DIS") {
                        $decrease = $decrease - $increase;
                        $increase = 0;
                    }
                }

                $description = $result['num'] ? $this->getDescriptionSO($result['num']) : $result['description'];
                $salesrepdetail = $this->getSalesRepName($result['ref_id']);

                $accounts_array['register'][] = [
                    'id' => $result['journal_id'],
                    'payee' => $result['cust_name'],
                    'cust_mobile' => $result['cust_mobile'],
                    'acc_id' => $result['acc_id'],
                    'number' => $result['num'] ? $this->getInvoiceNo($result['num']) : "",
                    'ref_id' => $result['ref_id'],
                    'date' => Carbon::parse($result['entry_date'])->format('d-m-Y'),
                    'account' => $result['acc_name'],
                    'detail' => $description . $salesrepdetail,
                    'increase' => $increase == 0 ? '' : $increase,
                    'decrease' => $decrease == 0 ? '' : $decrease,
                    'balance' => $balance
                ];
            }
        }

        return $accounts_array;
    }

    /**
     * Vendor Register (type_id = 2)
     */
    private function getVendorRegister(array $data): array
    {
        $accounts_array = ['register' => []];
        $balance = 0;
        $add_sale = 0;
        $po_return = false;

        // Get previous balance
        $pre_row = $this->getPreviousRowVendor($data);
        ds($pre_row);
        
        if ($pre_row && $pre_row->pre_total != null && $pre_row->pre_total != 0) {
            $sdate = isset($data['start_date']) ? Carbon::parse($data['start_date'])->format('d-m-Y') : "";
            
            $accounts_array['register'][] = [
                'id' => '',
                'payee' => $pre_row->vendor_name,
                'acc_id' => '',
                'number' => "",
                'ref_id' => "",
                'date' => $sdate,
                'account' => '',
                'detail' => 'Previous Balance',
                'increase' => "",
                'decrease' => "",
                'balance' => $pre_row->pre_total * -1
            ];
            $balance = $pre_row->pre_total * -1;
        }

        // Get register list
        $results = $this->getRegisterListVendor($data);
        $resultsCount = count($results);

        foreach ($results as $i => $result) {
            if (isset($data['loans']) && $data['loans'] == 1) {
                $decrease = $result['journal_amount'] > 0 ? $result['journal_amount'] : 0;
                $increase = $result['journal_amount'] < 0 ? -1 * $result['journal_amount'] : 0;
            } else {
                $increase = $result['journal_amount'] < 0 ? -1 * $result['journal_amount'] : 0;
                $decrease = $result['journal_amount'] > 0 ? $result['journal_amount'] : 0;
            }

            $number = "";
            if ($result['num']) {
                $number = $result['num'] < 0 ? -1 * $result['num'] : $result['num'];
            }

            if ($result['journal_type'] == "P_DIS") {
                $increase = -1 * $increase;
            }

            // $balance = $balance + $increase +  - $decrease;
            $balance = $balance + $increase + -1*($decrease);  
            ds($balance);
            if (
                $result['num'] > 0 && 
                $i + 1 < $resultsCount && 
                $results[$i + 1]['num'] == $result['num'] && 
                $results[$i + 1]['acc_id'] == $result['acc_id'] && 
                $results[$i + 1]['acc_id'] == "1"
            ) {
                if ($increase > 0) {
                    $add_sale = $add_sale + $increase;
                } else {
                    $po_return = true;
                    $add_sale = $add_sale + $decrease;
                }
            } else {
                if ($po_return == false) {
                    $increase = $increase + $add_sale;
                } else {
                    $po_return = false;
                    $decrease = $decrease + $add_sale;
                }

                if ($result['acc_id'] == 10 && $increase < 0) {
                    $increase = -1 * $increase;
                }

                $add_sale = 0;
                $salesrepdetail = $this->getSalesRepName($result['ref_id']);

                $accounts_array['register'][] = [
                    'id' => $result['journal_id'],
                    'payee' => $result['vendor_name'],
                    'number' => $result['num'] ? $this->getPOInvoiceNo($number) : "",
                    'acc_id' => $result['acc_id'],
                    'ref_id' => $result['ref_id'],
                    'date' => Carbon::parse($result['entry_date'])->format('d-m-Y'),
                    'account' => $result['acc_name'],
                    'detail' => $result['description'] . $salesrepdetail,
                    'increase' => $increase == 0 ? '' : $increase,
                    'decrease' => $decrease == 0 ? '' : $decrease,
                    'balance' => $balance
                ];
            }
        }

        return $accounts_array;
    }

    /**
     * Cash/Bank Register (type_id = 3)
     */
    private function getCashBankRegister(array $data): array
    {
        $accounts_array = ['register' => []];
        $balance = 0;
        $add_sale = 0;
        $sale_return = false;

        // Get previous balance
        $pre_row = $this->getPreviousRowCashBank($data);
        
        if ($pre_row && $pre_row->pre_total != null && $pre_row->pre_total != 0) {
            $sdate = isset($data['start_date']) ? Carbon::parse($data['start_date'])->format('d-m-Y') : "";
            
            $accounts_array['register'][] = [
                'id' => '',
                'payee' => $pre_row->acc_name,
                'acc_id' => '',
                'number' => "",
                'ref_id' => "",
                'date' => $sdate,
                'account' => $pre_row->acc_name . ' Account',
                'detail' => 'Previous Balance',
                'increase' => "",
                'decrease' => "",
                'balance' => $pre_row->pre_total
            ];
            $balance = $pre_row->pre_total;
        }

        // Get register list
        $results = $this->getRegisterListCashBank($data);
        $resultsCount = count($results);

        foreach ($results as $i => $result) {
            $amount = -1 * $result['journal_amount'];
            $increase = ($amount < 0) ? -1 * $amount : 0;
            $decrease = $amount > 0 ? $amount : 0;

            $balance = $balance + $increase - $decrease;

            if (
                $result['num'] > 0 && 
                $i + 1 < $resultsCount && 
                $results[$i + 1]['num'] == $result['num'] && 
                (
                    ($results[$i + 1]['acc_id'] == $result['acc_id'] && 
                    ($results[$i + 1]['acc_id'] == "5" || $results[$i + 1]['acc_id'] == "11")) ||
                    $results[$i + 1]['journal_type'] == "DIS"
                )
            ) {
                if ($results[$i]['journal_type'] == "DIS") {
                    $add_sale = $add_sale - $increase;
                } else {
                    if ($increase > 0) {
                        $add_sale = $add_sale + $increase;
                    } else {
                        $add_sale = $add_sale + $decrease;
                        $sale_return = true;
                    }
                }
            } else {
                if ($add_sale > 0) {
                    if ($sale_return == false) {
                        $increase = $increase + $add_sale;
                        $add_sale = 0;
                        if ($result['journal_type'] == "DIS") {
                            $increase = $increase - $decrease;
                            $decrease = 0;
                        }
                    } else {
                        $sale_return = false;
                        $decrease = $decrease + $add_sale;
                        $add_sale = 0;
                        if ($result['journal_type'] == "DIS") {
                            $decrease = $decrease - $increase;
                            $increase = 0;
                        }
                    }
                }

                $description = $result['details'];
                $acc_name = $result['o_acc_name'];

                if ($data['account_id'] == -1) {
                    if ($result['num']) {
                        $sale_invoce_details = $this->getDescriptionSO($result['num']);
                        $description = $this->getInvoiceNo($result['num']) . " - " . $sale_invoce_details;
                        if ($result['journal_type'] == "DIS") {
                            $acc_name = "Sales";
                        }
                    } else if ($result['journal_type'] == 'CUST_PAYME') {
                        $description = $description == "" ? "RECEIVED FROM CUSTOMER" : "RECEIVED FROM CUSTOMER ( " . $description . " )";
                    } else if ($result['journal_type'] == 'VENDOR_PAY') {
                        $description = $description == "" ? "PAID TO VENDOR" : "PAID TO VENDOR ( " . $description . " )";
                    } else if ($result['num'] == 0 && $result['journal_type'] == 'S') {
                        $description = $description == "" ? "CUSTOMER CHARGED" : "CUSTOMER CHARGED ( " . $description . " )";
                    } else if ($result['num'] == 0 && $result['journal_type'] == 'P') {
                        $description = $description == "" ? "VENDOR CHARGED" : "VENDOR CHARGED ( " . $description . " )";
                    }
                }

                $accounts_array['register'][] = [
                    'id' => $result['journal_id'],
                    'payee' => $result['acc_name'],
                    'number' => '',
                    'ref_id' => $result['ref_id'],
                    'date' => Carbon::parse($result['entry_date'])->format('d-m-Y'),
                    'detail' => $description,
                    'account' => $acc_name,
                    'increase' => $increase == 0 ? '' : $increase,
                    'decrease' => $decrease == 0 ? '' : $decrease,
                    'balance' => $balance
                ];
            }
        }

        return $accounts_array;
    }

    /**
     * Expense Register (type_id = 4)
     */
    private function getExpenseRegister(array $data): array
    {
        $accounts_array = ['register' => []];
        $balance = 0;

        // Get previous balance
        $pre_row = $this->getPreviousRowExpense($data);
        
        if ($pre_row && $pre_row->pre_total != null && $pre_row->pre_total != 0) {
            $sdate = isset($data['start_date']) ? Carbon::parse($data['start_date'])->format('d-m-Y') : "";
            
            $accounts_array['register'][] = [
                'id' => '',
                'payee' => $pre_row->acc_name,
                'acc_id' => '',
                'number' => "",
                'ref_id' => "",
                'date' => $sdate,
                'account' => $pre_row->acc_name . ' Account',
                'detail' => 'Previous Balance',
                'increase' => "",
                'decrease' => "",
                'balance' => $pre_row->pre_total
            ];
            $balance = $pre_row->pre_total;
        }

        // Get register list
        $results = $this->getRegisterListExpense($data);

        foreach ($results as $result) {
            $amount = -1 * $result['journal_amount'];
            $increase = ($amount < 0) ? -1 * $amount : 0;
            $decrease = $amount > 0 ? $amount : 0;

            $balance = $balance + $increase - $decrease;

            $accounts_array['register'][] = [
                'id' => $result['journal_id'],
                'payee' => $result['acc_name'],
                'number' => '',
                'ref_id' => $result['ref_id'],
                'date' => Carbon::parse($result['entry_date'])->format('d-m-Y'),
                'detail' => $result['details'],
                'account' => $result['acc_name'] . ' Account',
                'increase' => $increase == 0 ? '' : $increase,
                'decrease' => $decrease == 0 ? '' : $decrease,
                'balance' => $balance
            ];
        }

        return $accounts_array;
    }

    // ==================== CUSTOMER REGISTER QUERIES ====================
    
    private function getRegisterListCustomer($data)
    {
        $dateRange = "";
        if (isset($data['start_date']) && isset($data['end_date'])) {
            if (!empty($data['start_date']) && !empty($data['end_date'])) {
                $startDate = $data['start_date'];
                $endDate = $data['end_date'];
                $dateRange = " AND aj.entry_date >= '{$startDate}' AND aj.entry_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
            }
        }

        DB::statement("SET SQL_BIG_SELECTS=1");

        $sql = "SELECT ac.acc_name, aj.*, cus.cust_name, cus.cust_mobile 
                FROM account_journal aj
                LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
                LEFT JOIN customer cus ON (cus.cust_acc_id = aj.acc_id)
                WHERE aj.acc_id = {$data['account_id']}
                {$dateRange} 
                ORDER BY aj.entry_date ASC, aj.type DESC";

        $results = DB::select($sql);
        $registerAccounts = [];

        foreach ($results as $result) {
            $sql2 = "SELECT ac.acc_name, aj.* 
                     FROM account_journal aj
                     LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
                     WHERE aj.acc_id != {$result->acc_id} 
                     AND aj.ref_id = {$result->ref_id}";

            $aresult = DB::selectOne($sql2);

            if ($aresult) {
                $registerAccounts[] = [
                    'journal_id' => $aresult->journal_id,
                    'acc_name' => $aresult->acc_name,
                    'acc_id' => $aresult->acc_id,
                    'description' => $aresult->journal_details ?? '',
                    'cust_name' => $result->cust_name ?? '',
                    'cust_mobile' => $result->cust_mobile ?? '',
                    'ref_id' => $result->ref_id,
                    'journal_type' => $result->type,
                    'num' => $result->inv_id * -1,
                    'entry_date' => $result->entry_date,
                    'journal_amount' => $result->journal_amount
                ];
            }
        }

        return $registerAccounts;
    }

   private function getPreviousRowCustomer($data)
{
    $dateRange = "";
    if (isset($data['start_date']) && isset($data['end_date'])) {
        if (!empty($data['start_date']) && !empty($data['end_date'])) {
            $startDate = $data['start_date'];
            $dateRange = " AND aj.entry_date < '{$startDate}'";
        }
    }

    $sql = "SELECT ac.acc_name, SUM(aj.journal_amount) as pre_total, cus.cust_name 
            FROM account_journal aj
            LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
            LEFT JOIN customer cus ON (cus.cust_acc_id = aj.acc_id)
            WHERE aj.acc_id = {$data['account_id']}
            {$dateRange}
            GROUP BY ac.acc_name, cus.cust_name";

    return DB::selectOne($sql);
}


    // ==================== VENDOR REGISTER QUERIES ====================
    
    private function getRegisterListVendor($data)
    {
        $dateRange = "";
        if (isset($data['start_date']) && isset($data['end_date'])) {
            if (!empty($data['start_date']) && !empty($data['end_date'])) {
                $startDate = $data['start_date'];
                $endDate = $data['end_date'];
                $dateRange = " AND aj.entry_date >= '{$startDate}' AND aj.entry_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
            }
        }

        $sql = "SELECT ac.acc_name, aj.*, ven.vendor_name 
                FROM account_journal aj
                LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
                LEFT JOIN vendor ven ON (ven.vendor_acc_id = aj.acc_id)
                WHERE aj.acc_id = {$data['account_id']} 
                AND aj.type != 'PO_RET_A'
                {$dateRange} 
                ORDER BY aj.entry_date ASC";

        $results = DB::select($sql);
        $registerAccounts = [];

        foreach ($results as $result) {
            $sql2 = "SELECT ac.acc_name, aj.* 
                     FROM account_journal aj
                     LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
                     WHERE aj.acc_id != {$result->acc_id} 
                     AND aj.type != 'PO_RET_A' 
                     AND aj.ref_id = {$result->ref_id}";

            $aresult = DB::selectOne($sql2);

            if ($aresult) {
                $amount = $result->journal_amount;
                if ($result->type == "P_DIS") {
                    $amount = -1 * $amount;
                }

                $registerAccounts[] = [
                    'journal_id' => $aresult->journal_id,
                    'acc_name' => $aresult->acc_name,
                    'acc_id' => $aresult->acc_id,
                    'description' => $aresult->journal_details ?? '',
                    'vendor_name' => $result->vendor_name ?? '',
                    'journal_type' => $result->type,
                    'ref_id' => $result->ref_id,
                    'num' => $result->inv_id,
                    'entry_date' => $result->entry_date,
                    'journal_amount' => $amount
                ];
            }
        }

        return $registerAccounts;
    }

   private function getPreviousRowVendor($data)
    {
        $dateRange = "";
        if (isset($data['start_date']) && isset($data['end_date'])) {
            if (!empty($data['start_date']) && !empty($data['end_date'])) {
                $startDate = $data['start_date'];
                $dateRange = " AND aj.entry_date < '{$startDate}'";
            }
        }

        $sql = "SELECT ac.acc_name, SUM(aj.journal_amount) as pre_total, ven.vendor_name 
                FROM account_journal aj
                LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
                LEFT JOIN vendor ven ON (ven.vendor_acc_id = aj.acc_id)
                WHERE aj.acc_id = {$data['account_id']} 
                AND aj.type != 'PO_RET_A'
                {$dateRange}
                GROUP BY ac.acc_name, ven.vendor_name";

        return DB::selectOne($sql);
    }

    // ==================== CASH/BANK REGISTER QUERIES ====================
    
    private function getRegisterListCashBank($data)
    {
        $dateRange = "";
        if (isset($data['start_date']) && isset($data['end_date'])) {
            if (!empty($data['start_date']) && !empty($data['end_date'])) {
                $startDate = $data['start_date'];
                $endDate = $data['end_date'];
                $dateRange = " AND aj.entry_date >= '{$startDate}' AND aj.entry_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
            }
        }

        $sql = "SELECT ac.acc_name, aj.* 
                FROM account_journal aj
                LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
                WHERE aj.acc_id = {$data['account_id']}
                {$dateRange} 
                ORDER BY aj.journal_id ASC";

        $results = DB::select($sql);
        $registerAccounts = [];

        foreach ($results as $result) {
            $sql2 = "SELECT ac.acc_name, aj.* 
                     FROM account_journal aj
                     LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
                     WHERE aj.acc_id != {$result->acc_id} 
                     AND aj.ref_id = {$result->ref_id}";

            $aresult = DB::selectOne($sql2);

            if ($aresult) {
                $registerAccounts[] = [
                    'journal_id' => $aresult->journal_id,
                    'acc_name' => $result->acc_name,
                    'o_acc_name' => $aresult->acc_name,
                    'ref_id' => $result->ref_id,
                    'num' => $result->inv_id * -1,
                    'description' => $aresult->journal_details ?? '',
                    'acc_id' => $aresult->acc_id,
                    'details' => $result->journal_details ?? '',
                    'journal_type' => $result->type,
                    'entry_date' => $result->entry_date,
                    'journal_amount' => $result->journal_amount
                ];
            }
        }

        return $registerAccounts;
    }

    private function getPreviousRowCashBank($data)
{
    $dateRange = "";
    if (isset($data['start_date']) && isset($data['end_date'])) {
        if (!empty($data['start_date']) && !empty($data['end_date'])) {
            $startDate = $data['start_date'];
            $dateRange = " AND aj.entry_date < '{$startDate}'";
        }
    }

    $sql = "SELECT ac.acc_name, SUM(aj.journal_amount) as pre_total 
            FROM account_journal aj
            LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
            WHERE aj.acc_id = {$data['account_id']}
            {$dateRange}
            GROUP BY ac.acc_name";

    return DB::selectOne($sql);
}


    // ==================== EXPENSE REGISTER QUERIES ====================
    
    private function getRegisterListExpense($data)
    {
        $dateRange = "";
        if (isset($data['start_date']) && isset($data['end_date'])) {
            if (!empty($data['start_date']) && !empty($data['end_date'])) {
                $startDate = $data['start_date'];
                $endDate = $data['end_date'];
                $dateRange = " AND aj.entry_date >= '{$startDate}' AND aj.entry_date < DATE_ADD('{$endDate}', INTERVAL 1 DAY)";
            }
        }

        $sql = "SELECT ac.acc_name, aj.* 
                FROM account_journal aj
                LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
                WHERE aj.acc_id = {$data['account_id']}
                {$dateRange} 
                ORDER BY aj.entry_date, aj.journal_id ASC";

        $results = DB::select($sql);
        $registerAccounts = [];

        foreach ($results as $result) {
            $sql2 = "SELECT ac.acc_name, aj.* 
                     FROM account_journal aj
                     LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
                     WHERE aj.acc_id != {$result->acc_id} 
                     AND aj.ref_id = {$result->ref_id}";

            $aresult = DB::selectOne($sql2);

            if ($aresult) {
                $registerAccounts[] = [
                    'journal_id' => $aresult->journal_id,
                    'acc_name' => $result->acc_name,
                    'ref_id' => $result->ref_id,
                    'details' => $result->journal_details ?? '',
                    'entry_date' => $result->entry_date,
                    'journal_amount' => $result->journal_amount
                ];
            }
        }

        return $registerAccounts;
    }

   private function getPreviousRowExpense($data)
{
    $dateRange = "";
    if (isset($data['start_date']) && isset($data['end_date'])) {
        if (!empty($data['start_date']) && !empty($data['end_date'])) {
            $startDate = $data['start_date'];
            $dateRange = " AND aj.entry_date < '{$startDate}'";
        }
    }

    $sql = "SELECT ac.acc_name, SUM(aj.journal_amount) as pre_total 
            FROM account_journal aj
            LEFT JOIN account_chart ac ON (ac.acc_id = aj.acc_id)
            WHERE aj.acc_id = {$data['account_id']}
            {$dateRange}
            GROUP BY ac.acc_name";

    return DB::selectOne($sql);
}

    // ==================== HELPER METHODS ====================
     private function getDescriptionSO($id)
        {
            $result = DB::table('pos_invoice')
                        ->selectRaw('COUNT(invoice_id) as count, MAX(custom) as custom')
                        ->where('invoice_id', $id)
                        ->groupBy('invoice_id')
                        ->first();
                        
            if ($result && $result->custom == null) {
                return "Sale Invoice total";
            }
            return $result ? $result->custom : "";
        }
    private function getSalesRepName($refId)
    {
        $salesRepName = "";

        $sql = "SELECT sr_det.salesrep_id, sr.salesrep_name 
                FROM salesrep_detail sr_det
                LEFT JOIN salesrep sr ON (sr.id = sr_det.salesrep_id)
                WHERE sr_det.ref_id = {$refId}";

        $result = DB::selectOne($sql);

        if ($result) {
            $salesRepName = " - Sales Rep ( " . $result->salesrep_name . " )";
        }

        return $salesRepName;
    }

    private function getInvoiceNo($id)
    {
        $invoiceNo = "";

        $sql = "SELECT invoice_no, invoice_type 
                FROM pos_invoice
                WHERE invoice_id = '{$id}'";

        $result = DB::selectOne($sql);

        if ($result) {
            $invType = $result->invoice_type;
            $invoiceNoPrefix = "";

            if ($invType != null) {
                switch ($invType) {
                    case "2":
                        $invoiceNoPrefix = "SALE-";
                        break;
                    case "1":
                        $invoiceNoPrefix = "POS-";
                        break;
                    case "3":
                        $invoiceNoPrefix = "POS-RET-";
                        break;
                    case "4":
                        $invoiceNoPrefix = "SALE-RET-";
                        break;
                }
            }

            $invoiceNo = $result->invoice_no == null ? "" : ($invoiceNoPrefix . $result->invoice_no);
        }

        return $invoiceNo;
    }

    private function getPOInvoiceNo($id)
    {
        $invoiceNo = "";

        $sql = "SELECT invoice_no, invoice_type 
                FROM po_invoice
                WHERE invoice_id = '{$id}'";

        $result = DB::selectOne($sql);

        if ($result) {
            $invType = $result->invoice_type;
            $invoiceNoPrefix = "";

            if ($invType != null) {
                switch ($invType) {
                    case "1":
                        $invoiceNoPrefix = "PO-";
                        break;
                    case "2":
                        $invoiceNoPrefix = "PO-RET-";
                        break;
                }
            }

            $invoiceNo = $result->invoice_no == null ? "" : ($invoiceNoPrefix . $result->invoice_no);
        }

        return $invoiceNo;
    }
}
