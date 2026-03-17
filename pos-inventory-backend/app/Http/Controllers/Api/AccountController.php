<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AccountChart;
use App\Models\AccountJournal;
use App\Models\Customer;
use App\Models\CreditCardMerchant;
use App\Models\Vendor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;

class AccountController extends Controller
{

    public function saveUpdateAccount(Request $request)
    {
        // Validate the request
        $validator = Validator::make($request->all(), [
            'account_id' => 'required|integer|min:0',
            'acc_name' => 'required|string|max:255',
            'acc_description' => 'nullable|string|max:255',
            'acc_type_id' => 'required|integer',
            'acc_obalance' => 'nullable|numeric',
            'acc_status' => 'required|boolean',
            'percentage' => 'nullable|numeric|required_if:acc_type_id,16',
            'per_to_from' => 'nullable|string|max:255|required_if:acc_type_id,16',
            'entry_date' => 'nullable|date',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'status' => 'error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        // Sanitize name to handle HTML entities
        $name = str_replace(['&amp;', '&quot;'], ['&', '"'], $data['acc_name']);

        try {
            DB::beginTransaction();

            if ($data['account_id'] === 0) {
                // Create new account
                $account = AccountChart::create([
                    'acc_name' => $name,
                    'acc_description' => $data['acc_description'] ?? '',
                    'acc_type_id' => $data['acc_type_id'],
                    'opening_balance' => $data['acc_obalance'] ?? null,
                    'balance' => $data['acc_obalance'] ?? null,
                    'acc_status' => $data['acc_status'],
                    'last_changed' => now(),
                ]);

                $lastId = $account->acc_id;

                $percentage = isset($data['percentage']) ?? 0;
                // Handle credit card merchant for type_id 16
                if ($data['acc_type_id'] == 16) {
                    CreditCardMerchant::create([
                        'acc_id' => $lastId,
                        'percentage' => $percentage,
                        'fromto' => $data['per_to_from'],
                    ]);
                }

                // Set opening balance
                $this->setOpeningBalance($data, $lastId);
            } else {
                // Update existing account
                $account = AccountChart::findOrFail($data['account_id']);
                $account->update([
                    'acc_name' => $name,
                    'acc_description' => $data['acc_description'] ?? '',
                    'acc_type_id' => $data['acc_type_id'],
                    'opening_balance' => $data['acc_obalance'] ?? null,
                    'balance' => $data['acc_obalance'] ?? null,
                    'acc_status' => $data['acc_status'],
                    'last_changed' => now(),
                ]);

                $lastId = $account->acc_id;

                if ($data['acc_type_id'] == 16) {
                    $percentage = isset($data['percentage']) ?? 0;
                    // Update or create credit card merchant
                    CreditCardMerchant::updateOrCreate(
                        ['acc_id' => $lastId],
                        [
                            'percentage' => $percentage,
                            'fromto' => $data['per_to_from'],
                        ]
                    );
                } elseif ($data['acc_type_id'] == 14) {
                    // Delete related customer
                    Customer::where('cust_acc_id', $lastId)->delete();

                    // Handle account journal for type CUST_OB
                    $journal = AccountJournal::where('acc_id', $lastId)
                        ->where('type', 'CUST_OB')
                        ->first();

                    if ($journal) {
                        $ref_id = $journal->ref_id;
                        AccountJournal::where('ref_id', $ref_id)->delete();

                        if (isset($data['acc_obalance'])) {
                            $total_asset = $data['acc_obalance'];

                            // Insert new journal entry for receivable loans
                            $journal = AccountJournal::create([
                                'acc_id' => $lastId,
                                'journal_amount' => $total_asset,
                                'journal_details' => 'A / R Opening Balance',
                                'inv_id' => 0,
                                'item_id' => 0,
                                'currency_rate' => 1,
                                'currency_id' => 1,
                                'type' => 'R_LOAN',
                                'time' => now()->format('H:i:s'),
                                'entry_date' => now(),
                            ]);

                            // Update ref_id to journal_id
                            $journal->update(['ref_id' => $journal->journal_id]);

                            // Insert contra entry
                            AccountJournal::create([
                                'acc_id' => 8,
                                'journal_amount' => -1 * $total_asset,
                                'journal_details' => 'A / R Opening Balance',
                                'inv_id' => 0,
                                'item_id' => 0,
                                'ref_id' => $journal->journal_id,
                                'currency_rate' => 1,
                                'currency_id' => 1,
                                'type' => 'R_LOAN',
                                'time' => now()->format('H:i:s'),
                                'entry_date' => now(),
                            ]);
                        }
                    }
                }
            }

            DB::commit();

            return response()->json([
                'status' => 'success',
                'id' => $lastId,
                'message' => $data['account_id'] === 0 ? 'Account created successfully' : 'Account updated successfully',
            ], 200);

        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'status' => 'error',
                'message' => 'An error occurred while processing the account',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Set opening balance for the account by creating journal entries and related records.
     *
     * @param array $data
     * @param int $accountId
     * @return void
     */
    protected function setOpeningBalance(array $data, int $accountId)
    {
        if (!isset($data['acc_obalance']) || $data['acc_obalance'] == 0) {
            return;
        }

        $name = str_replace(['&amp;', '&quot;'], ['&', '"'], $data['acc_name']);
        $total_asset = $data['acc_obalance'];
        $entry_date = isset($data['entry_date']) ? $data['entry_date'] : now();

        switch ($data['acc_type_id']) {
            case 8: // Bank
                $journal = AccountJournal::create([
                    'acc_id' => $accountId,
                    'journal_amount' => $total_asset,
                    'journal_details' => 'Bank Opening Balance',
                    'inv_id' => 0,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'BANK',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);

                $journal->update(['ref_id' => $journal->journal_id]);

                AccountJournal::create([
                    'acc_id' => 6,
                    'journal_amount' => -1 * $total_asset,
                    'journal_details' => 'Bank Opening Balance',
                    'inv_id' => 0,
                    'ref_id' => $journal->journal_id,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'BANK',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);
                break;

            case 1: // Customer
                $journal = AccountJournal::create([
                    'acc_id' => $accountId,
                    'journal_amount' => $total_asset,
                    'journal_details' => 'Customer opening balance',
                    'inv_id' => 0,
                    'item_id' => 0,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'CUST_OB',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);

                $journal->update(['ref_id' => $journal->journal_id]);

                AccountJournal::create([
                    'acc_id' => 8,
                    'journal_amount' => -1 * $total_asset,
                    'journal_details' => 'Customer opening balance',
                    'inv_id' => 0,
                    'item_id' => 0,
                    'ref_id' => $journal->journal_id,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'CUST_OB',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);

                Customer::create([
                    'cust_name' => $name,
                    'cust_group_id' => 1,
                    'cust_type_id' => 1,
                    'cust_acc_id' => $accountId,
                    'cust_ct_name' => '',
                    'cust_phone' => '',
                    'cust_mobile' => '',
                    'cust_email' => '',
                    'cust_credit_limit' => 0,
                    'cust_fax' => '',
                    'cust_address' => '',
                    'time' => now()->format('H:i:s'),
                    'cust_price_level' => 0,
                ]);
                break;

            case 2: // Vendor
                $journal = AccountJournal::create([
                    'acc_id' => 9,
                    'journal_amount' => $total_asset,
                    'journal_details' => 'Vendor opening balance',
                    'inv_id' => 0,
                    'item_id' => 0,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'VEND_OB',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);

                $journal->update(['ref_id' => $journal->journal_id]);

                AccountJournal::create([
                    'acc_id' => $accountId,
                    'journal_amount' => -1 * $total_asset,
                    'journal_details' => 'Vendor opening balance',
                    'inv_id' => 0,
                    'item_id' => 0,
                    'ref_id' => $journal->journal_id,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'VEND_OB',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);

                Vendor::create([
                    'vendor_name' => $name,
                    'vendor_acc_id' => $accountId,
                    'vendor_ct_name' => '',
                    'vendor_phone' => '',
                    'vendor_mobile' => '',
                    'vendor_email' => '',
                    'vendor_fax' => '',
                    'vendor_address' => '',
                ]);
                break;

            case 5: // Expenses
                $journal = AccountJournal::create([
                    'acc_id' => -1,
                    'journal_amount' => -1*$total_asset,
                    'journal_details' => 'Expense Opening Balance',
                    'inv_id' => 0,
                    'item_id' => 0,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'EXPENSE',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);

                $journal->update(['ref_id' => $journal->journal_id]);

                AccountJournal::create([
                    'acc_id' => $accountId,
                    'journal_amount' => $total_asset,
                    'journal_details' => 'Expense Opening Balance',
                    'inv_id' => 0,
                    'item_id' => 0,
                    'ref_id' => $journal->journal_id,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'EXPENSE',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);
                break;

            case 10: // Other Expenses
                $journal = AccountJournal::create([
                    'acc_id' => -1,
                    'journal_amount' => $total_asset,
                    'journal_details' => 'Other Expense Opening Balance',
                    'inv_id' => 0,
                    'item_id' => 0,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'OEXPENSE',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);

                $journal->update(['ref_id' => $journal->journal_id]);

                AccountJournal::create([
                    'acc_id' => $accountId,
                    'journal_amount' => -1 * $total_asset,
                    'journal_details' => 'Other Expense Opening Balance',
                    'inv_id' => 0,
                    'item_id' => 0,
                    'ref_id' => $journal->journal_id,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'OEXPENSE',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);
                break;

            case 14: // Receivable Loans
                $journal = AccountJournal::create([
                    'acc_id' => $accountId,
                    'journal_amount' => $total_asset,
                    'journal_details' => 'A / R Opening Balance',
                    'inv_id' => 0,
                    'item_id' => 0,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'R_LOAN',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);

                $journal->update(['ref_id' => $journal->journal_id]);

                AccountJournal::create([
                    'acc_id' => 8,
                    'journal_amount' => -1 * $total_asset,
                    'journal_details' => 'A / R Opening Balance',
                    'inv_id' => 0,
                    'item_id' => 0,
                    'ref_id' => $journal->journal_id,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'R_LOAN',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);
                break;

            case 15: // Payable Loans
            case 6: // Loans
                $journal = AccountJournal::create([
                    'acc_id' => 9,
                    'journal_amount' => $total_asset,
                    'journal_details' => 'A / P Opening Balance',
                    'inv_id' => 0,
                    'item_id' => 0,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'VENDOR_PAY',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);

                $journal->update(['ref_id' => $journal->journal_id]);

                AccountJournal::create([
                    'acc_id' => $accountId,
                    'journal_amount' => -1 * $total_asset,
                    'journal_details' => 'A / P Opening Balance',
                    'inv_id' => 0,
                    'item_id' => 0,
                    'ref_id' => $journal->journal_id,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'VENDOR_PAY',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);
                break;

            case 17: // Credit Card
                $journal = AccountJournal::create([
                    'acc_id' => $accountId,
                    'journal_amount' => $total_asset,
                    'journal_details' => 'Credit Card Opening Balance',
                    'inv_id' => 0,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'CREDIT',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);

                $journal->update(['ref_id' => $journal->journal_id]);

                AccountJournal::create([
                    'acc_id' => 6,
                    'journal_amount' => -1 * $total_asset,
                    'journal_details' => 'Credit Card Opening Balance',
                    'inv_id' => 0,
                    'ref_id' => $journal->journal_id,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'CREDIT',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $entry_date,
                ]);
                break;
        }
    }

     public function getAllExpenses()
    {
        try {
            $expenses = AccountChart::where('acc_type_id', 5)
                ->select('acc_id as id', 'acc_name as name', 'acc_status as enabled', 'acc_description as description', 
                         'acc_type_id as type_id', 'opening_balance', 'last_changed as entry_date')
                ->get();

            return response()->json([
                'status' => 'success',
                'data' => $expenses,
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Failed to retrieve expenses',
                'error' => $e->getMessage(),
            ], 500);
        }
    }


public function getRegisterList(Request $request, int $account_id)
{
    try {
        // 1) Validate input
        $v = Validator::make($request->all(), [
            'start_date' => ['nullable', 'date'],
            'end_date'   => ['nullable', 'date', 'after_or_equal:start_date'],
        ]);
        if ($v->fails()) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Invalid date parameters',
                'errors'  => $v->errors(),
            ], 422);
        }

        $startDate = $request->input('start_date') ? Carbon::parse($request->input('start_date'))->startOfDay() : null;
        $endDate   = $request->input('end_date')   ? Carbon::parse($request->input('end_date'))->endOfDay()   : null;

        // 2) Previous balance (only if start_date provided)
        $preTotalQuery = DB::table('account_journal as aj')
            ->leftJoin('account_chart as ac', 'ac.acc_id', '=', 'aj.acc_id')
            ->where('aj.acc_id', $account_id);

        if ($startDate) {
            $preTotalQuery->where('aj.entry_date', '<', $startDate);
        }

        $preRow = $preTotalQuery
            ->selectRaw('COALESCE(SUM(aj.journal_amount), 0) as pre_total, COALESCE(MAX(ac.acc_name), "") as acc_name')
            ->first();

        $preTotal = (float) ($preRow->pre_total ?? 0);
        $preAccName = (string) ($preRow->acc_name ?? '');

        // 3) Register list inside the range (inclusive end)
        $registerQuery = DB::table('account_journal as aj')
            // self account name (optional but kept for completeness)
            ->leftJoin('account_chart as ac_self', 'ac_self.acc_id', '=', 'aj.acc_id')
            // join "other" line(s) of the same ref (counterparty lines)
            ->leftJoin('account_journal as aj2', function ($join) {
                $join->on('aj2.ref_id', '=', 'aj.ref_id')
                     ->whereColumn('aj2.acc_id', '!=', 'aj.acc_id');
            })
            ->leftJoin('account_chart as ac_other', 'ac_other.acc_id', '=', 'aj2.acc_id')
            ->where('aj.acc_id', $account_id);

        if ($startDate && $endDate) {
            // same logic as: entry_date >= start_date AND entry_date < end_date + 1 day
            $registerQuery->whereBetween('aj.entry_date', [$startDate, $endDate]);
        } elseif ($startDate) {
            $registerQuery->where('aj.entry_date', '>=', $startDate);
        } elseif ($endDate) {
            $registerQuery->where('aj.entry_date', '<=', $endDate);
        }

        // Group to avoid duplicates when a ref_id has multiple other lines.
        $rows = $registerQuery
            ->groupBy('aj.journal_id', 'aj.ref_id', 'aj.entry_date', 'aj.journal_details', 'aj.journal_amount', 'ac_self.acc_name')
            ->orderBy('aj.entry_date')
            ->orderBy('aj.journal_id')
            ->get([
                'aj.journal_id',
                'aj.ref_id',
                'aj.entry_date',
                'aj.journal_details',
                'aj.journal_amount',
                // Prefer the "other" account as payee; fall back to self if null (handled below)
                DB::raw('MAX(ac_other.acc_name) as other_acc_name'),
                'ac_self.acc_name as self_acc_name',
            ]);

        // 4) Build response with running balance
        $register = [];
        $balance = $preTotal;

        if ($balance != 0) {
            $register[] = [
                'id'        => '',
                'payee'     => $preAccName,
                'acc_id'    => '',
                'number'    => '',
                'ref_id'    => '',
                'date'      => $startDate ? $startDate->format('d-m-Y') : '',
                'account'   => ($preAccName ? $preAccName.' ' : '').'Account',
                'detail'    => 'Previous Balance',
                'increase'  => '',
                'decrease'  => '',
                'balance'   => $balance,
            ];
        }

        foreach ($rows as $r) {
            // Amount/sign logic preserved from your code:
            $amount   = -1 * (float)$r->journal_amount;
            $increase = $amount < 0 ? -1 * $amount : 0.0;
            $decrease = $amount > 0 ? $amount : 0.0;
            $balance  = $balance + $increase - $decrease;

            $payeeName = $r->other_acc_name ?: $r->self_acc_name;

            $register[] = [
                'id'        => (int) $r->journal_id,
                'payee'     => (string) $payeeName,
                'number'    => '',
                'ref_id'    => (int) $r->ref_id,
                'date'      => Carbon::parse($r->entry_date)->format('d-m-Y'),
                'detail'    => (string) $r->journal_details,
                'account'   => (string) ($payeeName ? $payeeName.' Account' : 'Account'),
                'increase'  => $increase == 0.0 ? '' : $increase,
                'decrease'  => $decrease == 0.0 ? '' : $decrease,
                'balance'   => $balance,
            ];
        }

        return response()->json([
            'status' => 'success',
            'data'   => $register,
        ], 200);

    } catch (\Throwable $e) {
        return response()->json([
            'status'  => 'error',
            'message' => 'Failed to retrieve register list',
            'error'   => $e->getMessage(),
        ], 500);
    }
}


    public function getLoanAccounts(): JsonResponse
    {
        try {
            $accounts = DB::table('account_chart')
                ->where('acc_type_id', 6)
                ->select(
                    'acc_id',
                    'acc_name',
                    'balance as current_balance'
                )
                ->orderBy('acc_name')
                ->get();

            return response()->json([
                'success' => true,
                'accounts' => $accounts
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch loan accounts',
                'accounts' => []
            ], 500);
        }
    }
}