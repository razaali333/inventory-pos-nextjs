<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class RegisterPaymentController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'type' => 'required|in:1,2,3,4',
            'R_caccount_id' => 'required|integer',
            'payment_method' => 'required|integer',
            'payment_type' => 'required|string',
            'paid_total' => 'required|numeric',
            'payment_remarks' => 'nullable|string',
            'payment_paid_date' => 'required|string',
            'payment_time' => 'required|string',
            'salesrep_id' => 'nullable|integer',
        ]);

        try {
            DB::beginTransaction();

            switch ($data['type']) {
                case '1': // Customer Payment
                    $this->saveCustomerPayment($data);
                    break;
                case '2': // Vendor Payment
                    $this->saveVendorPayment($data);
                    break;
                case '3': // Bank Payment
                    $this->saveBankPayment($data);
                    break;
                case '4': // Expense Payment
                    $this->saveExpensePayment($data);
                    break;
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'action' => '1',
                'message' => 'Payment saved successfully'
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Failed to save payment: ' . $e->getMessage()
            ], 500);
        }
    }

    private function saveCustomerPayment(array $data): void
    {
        $paymentDate = $this->parsePaymentDate($data['payment_paid_date'], $data['payment_time']);
        
        $query = DB::table('customer')
            ->where('cust_acc_id', $data['R_caccount_id'])
            ->first();

        $journalType = 'CUST_PAYME';
        $changeDirection = 1;
        $chargedAccount = 6;

        if ($query) {
            $custId = $query->cust_id;
        } else {
            $custId = 0;
            $journalType = 'R_LOAN';
            $changeDirection = -1;
            $chargedAccount = $data['payment_method'];
        }

        $totalAsset = $data['paid_total'];

        if ($data['payment_type'] == "1") {
            // Insert first journal entry
            $journalId = DB::table('account_journal')->insertGetId([
                'acc_id' => $data['payment_method'],
                'journal_amount' => $totalAsset * $changeDirection,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'item_id' => $custId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => $journalType,
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            // Update ref_id
            DB::table('account_journal')
                ->where('journal_id', $journalId)
                ->update(['ref_id' => $journalId]);

            // Insert second journal entry
            DB::table('account_journal')->insert([
                'acc_id' => $data['R_caccount_id'],
                'journal_amount' => -1 * $totalAsset * $changeDirection,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'ref_id' => $journalId,
                'item_id' => $custId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => $journalType,
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $this->salesRepEntry($data, $journalId);
        } elseif ($data['payment_type'] == "2") {
            $chargedAccount = $data['payment_method'];

            $journalId = DB::table('account_journal')->insertGetId([
                'acc_id' => $data['R_caccount_id'],
                'journal_amount' => $totalAsset * $changeDirection,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'item_id' => $custId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'S',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('account_journal')
                ->where('journal_id', $journalId)
                ->update(['ref_id' => $journalId]);

            DB::table('account_journal')->insert([
                'acc_id' => $chargedAccount,
                'journal_amount' => -1 * $totalAsset * $changeDirection,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'ref_id' => $journalId,
                'item_id' => $custId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'S',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $this->salesRepEntry($data, $journalId);
        } elseif ($data['payment_type'] == "3") {
            $discountAccount = DB::table('account_chart')
                ->where('acc_name', 'Discount')
                ->where('acc_description', '{{DISCOUNT_ACCOUNT_SYSTEM}}')
                ->value('acc_id');

            $journalId = DB::table('account_journal')->insertGetId([
                'acc_id' => $discountAccount,
                'journal_amount' => $totalAsset,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'item_id' => $custId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'DIS',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('account_journal')
                ->where('journal_id', $journalId)
                ->update(['ref_id' => $journalId]);

            DB::table('account_journal')->insert([
                'acc_id' => $data['R_caccount_id'],
                'journal_amount' => -1 * $totalAsset,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'ref_id' => $journalId,
                'item_id' => $custId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'DIS',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $this->salesRepEntry($data, $journalId);
        }
    }

    private function saveVendorPayment(array $data): void
    {
        $paymentDate = $this->parsePaymentDate($data['payment_paid_date'], $data['payment_time']);
        
        $query = DB::table('vendor')
            ->where('vendor_acc_id', $data['R_caccount_id'])
            ->first();

        $changeDirection = 1;
        $vendorId = $query ? $query->vendor_id : 0;
        
        if (!$query) {
            $changeDirection = -1;
        }

        $totalAsset = $data['paid_total'];

        if ($data['payment_type'] == "1") {
            $journalId = DB::table('account_journal')->insertGetId([
                'acc_id' => $data['payment_method'],
                'journal_amount' => -1 * $totalAsset * $changeDirection,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'item_id' => $vendorId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'VENDOR_PAY',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('account_journal')
                ->where('journal_id', $journalId)
                ->update(['ref_id' => $journalId]);

            DB::table('account_journal')->insert([
                'acc_id' => $data['R_caccount_id'],
                'journal_amount' => $totalAsset * $changeDirection,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'ref_id' => $journalId,
                'item_id' => $vendorId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'VENDOR_PAYMENT',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $this->salesRepEntry($data, $journalId);
        } elseif ($data['payment_type'] == "2") {
            $journalId = DB::table('account_journal')->insertGetId([
                'acc_id' => $data['payment_method'],
                'journal_amount' => $totalAsset * $changeDirection,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'item_id' => $vendorId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'P',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('account_journal')
                ->where('journal_id', $journalId)
                ->update(['ref_id' => $journalId]);

            DB::table('account_journal')->insert([
                'acc_id' => $data['R_caccount_id'],
                'journal_amount' => -1 * $totalAsset * $changeDirection,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'ref_id' => $journalId,
                'item_id' => $vendorId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'P',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $this->salesRepEntry($data, $journalId);
        } elseif ($data['payment_type'] == "3") {
            $discountAccount = DB::table('account_chart')
                ->where('acc_name', 'Purchase Discount')
                ->where('acc_description', '{{PURCHASE_DISCOUNT_INCOME_ACCOUNT_SYSTEM}}')
                ->value('acc_id');

            $journalId = DB::table('account_journal')->insertGetId([
                'acc_id' => $discountAccount,
                'journal_amount' => -1 * $totalAsset,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'item_id' => $vendorId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'P_DIS',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('account_journal')
                ->where('journal_id', $journalId)
                ->update(['ref_id' => $journalId]);

            DB::table('account_journal')->insert([
                'acc_id' => $data['R_caccount_id'],
                'journal_amount' => $totalAsset,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'ref_id' => $journalId,
                'item_id' => $vendorId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'P_DIS',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $this->salesRepEntry($data, $journalId);
        }
    }

    private function saveBankPayment(array $data): void
    {
        $paymentDate = $this->parsePaymentDate($data['payment_paid_date'], $data['payment_time']);
        $totalAsset = $data['paid_total'];

        $journalId = DB::table('account_journal')->insertGetId([
            'acc_id' => $data['payment_method'],
            'journal_amount' => -1 * $totalAsset,
            'journal_details' => $data['payment_remarks'] ?? '',
            'inv_id' => 0,
            'currency_rate' => 1,
            'currency_id' => 1,
            'type' => 'BANK',
            'time'=> now()->format('H:i:s'),
            'entry_date' => $paymentDate,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('account_journal')
            ->where('journal_id', $journalId)
            ->update(['ref_id' => $journalId]);

        DB::table('account_journal')->insert([
            'acc_id' => $data['R_caccount_id'],
            'journal_amount' => $totalAsset,
            'journal_details' => $data['payment_remarks'] ?? '',
            'inv_id' => 0,
            'ref_id' => $journalId,
            'currency_rate' => 1,
            'currency_id' => 1,
            'type' => 'BANK',
            'time'=> now()->format('H:i:s'),
            'entry_date' => $paymentDate,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    private function saveExpensePayment(array $data): void
    {
        $paymentDate = $this->parsePaymentDate($data['payment_paid_date'], $data['payment_time']);
        $totalAsset = $data['paid_total'];

        if ($data['payment_type'] == "1") {
            $journalId = DB::table('account_journal')->insertGetId([
                'acc_id' => $data['payment_method'],
                'journal_amount' => -1 * $totalAsset,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'EXPENSE',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('account_journal')
                ->where('journal_id', $journalId)
                ->update(['ref_id' => $journalId]);

            DB::table('account_journal')->insert([
                'acc_id' => $data['R_caccount_id'],
                'journal_amount' => $totalAsset,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'ref_id' => $journalId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'EXPENSE',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $this->salesRepEntry($data, $journalId);
        } elseif ($data['payment_type'] == "2") {
            $journalId = DB::table('account_journal')->insertGetId([
                'acc_id' => $data['payment_method'],
                'journal_amount' => $totalAsset,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'EXPENSE',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('account_journal')
                ->where('journal_id', $journalId)
                ->update(['ref_id' => $journalId]);

            DB::table('account_journal')->insert([
                'acc_id' => $data['R_caccount_id'],
                'journal_amount' => -1 * $totalAsset,
                'journal_details' => $data['payment_remarks'] ?? '',
                'inv_id' => 0,
                'ref_id' => $journalId,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'EXPENSE',
                'time'=> now()->format('H:i:s'),
                'entry_date' => $paymentDate,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $this->salesRepEntry($data, $journalId);
        }
    }

    private function parsePaymentDate(string $date, string $time): string
    {
        // Parse dd-MM-yyyy format
        $parts = preg_split('/[\/\-\.]/', $date);
        if (count($parts) === 3) {
            return "{$parts[2]}-{$parts[1]}-{$parts[0]} {$time}";
        }
        return now()->format('Y-m-d H:i:s');
    }

    private function salesRepEntry(array $data, int $journalId): void
    {
        if (isset($data['salesrep_id']) && $data['salesrep_id']) {
            DB::table('salesrep_detail')->insert([
                'salesrep_id' => $data['salesrep_id'],
                'ref_id' => $journalId,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    // app/Http/Controllers/Api/AccountController.php

    public function getCashBalance(): JsonResponse
    {
        try {
            $balance = DB::table('account_journal')
                ->where('acc_id', -1)
                ->sum('journal_amount');

            return response()->json([
                'success' => true,
                'balance' => $balance ?? 0
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch cash balance',
                'balance' => 0
            ], 500);
        }
    }

    // app/Http/Controllers/Api/AccountController.php

public function getCashBankAccounts(): JsonResponse
{
    try {
     $accounts = DB::table('account_chart')
            ->where('acc_type_id', 8)
            ->select('acc_id', 'acc_name', DB::raw("'BANK' as acc_code"))
            ->orderBy('acc_name')
            ->get();
        // ds($accounts);

        return response()->json([
            'success' => true,
            'accounts' => $accounts
        ]);
    } catch (\Exception $e) {
        return response()->json([
            'success' => false,
            'message' => 'Failed to fetch cash & bank accounts',
            'accounts' => []
        ], 500);
    }
}
}