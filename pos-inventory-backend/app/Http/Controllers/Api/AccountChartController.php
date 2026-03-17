<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AccountChart;
use Illuminate\Http\Request;
use App\Models\AccountJournal;
use App\Models\CreditCardMerchant;
use App\Models\Customer;
use App\Models\Vendor;

use Illuminate\Support\Facades\DB;
class AccountChartController extends Controller
{
     public function index(Request $request)
    {
        $q = AccountChart::query()->select([
            'acc_id',
            'acc_name',
            'acc_description',
            'acc_type_id',
            'acc_type',
            'opening_balance',
            'balance',
            'last_changed',
            'acc_status',
        ]);

        if ($s = $request->query('search')) {
            $q->where('acc_name', 'like', "%{$s}%");
        }

        if ($request->has('active')) {
            $q->where('acc_status', $request->boolean('active') ? 1 : 0);
        }

        $sortable = ['acc_name','acc_type','last_changed','opening_balance'];
        $sort  = in_array($request->query('sort'), $sortable, true) ? $request->query('sort') : 'acc_id';
        $order = $request->query('order') === 'desc' ? 'desc' : 'asc';

        $rows = $q->orderBy($sort, $order)->get();

        return response()->json([
            'data' => $rows,
            'meta' => ['count' => $rows->count()],
        ]);
    }

        public function saveOrUpdate(Request $request)
    {
        // Validate incoming payload
        $data = $request->validate([
            'account_id'     => 'nullable|integer',
            'acc_name'       => 'required|string|max:255',
            'acc_description'=> 'nullable|string',
            'acc_type_id'    => 'required|integer',
            'acc_status'     => 'required', // 1/0, true/false, "Enabled"/"Disabled"
            'acc_obalance'   => 'nullable|numeric',
            // optional when acc_type_id == 16
            'percentage'     => 'nullable|numeric',
            'per_to_from'    => 'nullable|string|max:255',
        ]);

        // Clean legacy encoding like the original code
        $name = str_replace(['&amp;', '&quot;'], ['&', '"'], $data['acc_name']);
        $accStatus = $this->toBool($data['acc_status']) ? 1 : 0;
        $hasOb = array_key_exists('acc_obalance', $data) && $data['acc_obalance'] !== null && $data['acc_obalance'] !== '';
        $obal = $hasOb ? (float)$data['acc_obalance'] : null;

        return DB::transaction(function () use ($data, $name, $accStatus, $obal) {
            $now = now();

            // CREATE
            if (empty($data['account_id']) || (int)$data['account_id'] === 0) {
                $attrs = [
                    'acc_name'        => $name,
                    'acc_description' => $data['acc_description'] ?? null,
                    'acc_type_id'     => (int)$data['acc_type_id'],
                    // keep acc_type string if you store display name there, otherwise set from a lookup
                    'acc_type'        => 0,
                    'acc_status'      => $accStatus,
                    'last_changed'    => $now,
                ];

                if ($obal !== null) {
                    $attrs['opening_balance'] = $obal;
                    $attrs['balance']         = $obal;
                }

                /** @var AccountChart $acc */
                $acc = AccountChart::create($attrs);

                // Opening balance journals (optional, call only if you need double-entry)
                $this->setOpeningBalance($data, $acc->acc_id);


                // If Credit Card Merchant type (id == 16)
                if ((int)$data['acc_type_id'] === 16) {
                    CreditCardMerchant::create([
                        'acc_id'     => $acc->acc_id,
                        'percentage' => $data['percentage'] ?? 0,
                        'fromto'     => $data['per_to_from'] ?? null,
                    ]);
                }

                return response()->json([
                    'data' => $this->freshRow($acc->acc_id),
                    'message' => 'Account created',
                ], 201);
            }

            // UPDATE
            $accId = (int)$data['account_id'];
            /** @var AccountChart $acc */
            $acc = AccountChart::findOrFail($accId);

            $acc->acc_name        = $name;
            $acc->acc_description = $data['acc_description'] ?? null;
            $acc->acc_type_id     = (int)$data['acc_type_id'];
            $acc->acc_type        = 0;
            if ($obal !== null) {
                $acc->opening_balance = $obal;
            }
            $acc->acc_status    = $accStatus;
            $acc->last_changed  = $now;
            $acc->save();

            // If Credit Card Merchant type (id == 16): upsert
            if ((int)$data['acc_type_id'] === 16) {
                CreditCardMerchant::updateOrCreate(
                    ['acc_id' => $accId],
                    ['percentage' => $data['percentage'] ?? 0, 'fromto' => $data['per_to_from'] ?? null]
                );
            }
            // Else if Receivable (?) type (id == 14): mimic legacy behavior
            else if ((int)$data['acc_type_id'] === 14) {
                // Delete any linked customers by this account
                Customer::where('cust_acc_id', $accId)->delete();

                // Find existing opening-balance journal (CUST_OB), wipe its ref group
                $custOb = AccountJournal::where('acc_id', $accId)->where('type', 'CUST_OB')->first();
                if ($custOb) {
                    AccountJournal::where('ref_id', $custOb->ref_id)->delete();
                }

                // Re-create A/R Opening Balance pair (R_LOAN) like original
                $totalAsset = (float)($data['acc_obalance'] ?? 0);

                if ($totalAsset != 0.0) {
                    // First leg
                    $first = AccountJournal::create([
                        'acc_id'         => $accId,
                        'journal_amount' => $totalAsset,
                        'journal_details'=> 'A / R Opening Balance',
                        'inv_id'         => 0,
                        'item_id'        => 0,
                        'currency_rate'  => 1,
                        'currency_id'    => 1,
                        'type'           => 'R_LOAN',
                        'entry_date'     => now(),
                    ]);
                    // Make its own ref_id point to itself
                    $first->ref_id = $first->journal_id;
                    $first->save();

                    // Second leg (counter account hard-coded 8 like legacy)
                    AccountJournal::create([
                        'acc_id'         => 8, // ⚠️ if 8 is different in your chart, change here
                        'journal_amount' => -1 * $totalAsset,
                        'journal_details'=> 'A / R Opening Balance',
                        'inv_id'         => 0,
                        'item_id'        => 0,
                        'ref_id'         => $first->journal_id,
                        'currency_rate'  => 1,
                        'currency_id'    => 1,
                        'type'           => 'R_LOAN',
                        'entry_date'     => now(),
                    ]);
                }
            }

            return response()->json([
                'data' => $this->freshRow($accId),
                'message' => 'Account updated',
            ]);
        });
    }

    private function toBool(mixed $v): bool
    {
        if (is_bool($v)) return $v;
        if (is_numeric($v)) return ((int)$v) === 1;
        if (is_string($v)) return in_array(strtolower($v), ['1','true','enabled'], true);
        return false;
    }

    private function lookupTypeName(int $accTypeId): ?string
    {
        // If you keep display name in account_type table:
        return DB::table('account_type')->where('acc_type_id', $accTypeId)->value('acc_type_name');
    }

    private function freshRow(int $accId)
    {
        return AccountChart::select([
            'acc_id','acc_name','acc_description','acc_type_id','acc_type',
            'opening_balance','balance','last_changed','acc_status',
        ])->find($accId);
    }

    /**
     * Optional: create paired opening balance journals.
     * Configure your contra account via env ACC_OB_CONTRA_ACC_ID (e.g. equity).
     */
   private function setOpeningBalance(array $data, int $lastId): void
{
    // Mirror legacy string cleanup
    $result = str_replace("&amp;", '&', $data["acc_name"] ?? '');
    $name   = str_replace("&quot;", '"', $result);

    // Opening balance guard
    if (!isset($data["acc_obalance"])) return;
    $total = (float) $data["acc_obalance"];
    if ($total == 0.0) return;

    // Some entries want a provided entry_date; otherwise use now()
    $ed = $data['entry_date'] ?? now();

    // Short helper to create a journal and get its id
    $createJournal = function (array $attrs): int {
        $row = \App\Models\AccountJournal::create($attrs);
        return (int) $row->journal_id;
    };

    // Update ref_id to self
    $setSelfRef = function (int $jid): void {
        \App\Models\AccountJournal::where('journal_id', $jid)->update(['ref_id' => $jid]);
    };

    // Switch by acc_type_id (same ids as your legacy)
    switch ((int) ($data["acc_type_id"] ?? 0)) {
        // 8 = Bank
        case 8: {
            $jid = $createJournal([
                'acc_id'         => $lastId,
                'journal_amount' => $total,
                'journal_details'=> 'Bank Opening Balance',
                'inv_id'         => 0,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'BANK',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => $ed,
            ]);
            $setSelfRef($jid);

            $createJournal([
                'acc_id'         => 6, // contra
                'journal_amount' => -1 * $total,
                'journal_details'=> 'Bank Opening Balance',
                'inv_id'         => 0,
                'ref_id'         => $jid,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'BANK',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => $ed,
            ]);
            break;
        }

        // 1 = Customer (A/R)
        case 1: {
            $jid = $createJournal([
                'acc_id'         => $lastId,
                'journal_amount' => $total,
                'journal_details'=> 'Customer opening balance',
                'inv_id'         => 0,
                'item_id'        => 0,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'CUST_OB',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => now(),
            ]);
            $setSelfRef($jid);

            $createJournal([
                'acc_id'         => 8, // contra
                'journal_amount' => -1 * $total,
                'journal_details'=> 'Customer opening balance',
                'inv_id'         => 0,
                'item_id'        => 0,
                'ref_id'         => $jid,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'CUST_OB',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => now(),
            ]);

            // Create minimal Customer record like legacy
            \App\Models\Customer::create([
                'cust_name'        => $name,
                'cust_group_id'    => 1,
                'cust_type_id'     => 1,
                'cust_acc_id'      => $lastId,
                'cust_ct_name'     => '',
                'cust_phone'       => '',
                'cust_mobile'      => '',
                'cust_email'       => '',
                'cust_credit_limit'=> 0,
                'cust_fax'         => '',
                'cust_address'     => '',
                'cust_price_level' => 0,
            ]);
            break;
        }

        // 2 = Vendor (A/P)
        case 2: {
            $jid = $createJournal([
                'acc_id'         => 9, // contra
                'journal_amount' => $total,
                'journal_details'=> 'Vendor opening balance',
                'inv_id'         => 0,
                'item_id'        => 0,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'VEND_OB',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => now(),
            ]);
            $setSelfRef($jid);

            $createJournal([
                'acc_id'         => $lastId,
                'journal_amount' => -1 * $total,
                'journal_details'=> 'Vendor opening balance',
                'inv_id'         => 0,
                'item_id'        => 0,
                'ref_id'         => $jid,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'VEND_OB',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => now(),
            ]);

            Vendor::create([
                'vendor_name'   => $name,
                'vendor_acc_id' => $lastId,
                'vendor_ct_name'=> '',
                'vendor_phone'  => '',
                'vendor_mobile' => '',
                'vendor_email'  => '',
                'vendor_fax'    => '',
                'vendor_address'=> '',
            ]);
            break;
        }

        // 5 = Expenses
        case 5: {
            $jid = $createJournal([
                'acc_id'         => -1, // as per legacy
                'journal_amount' => $total,
                'journal_details'=> 'Expense Opening Balance',
                'inv_id'         => 0,
                'item_id'        => 0,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'EXPENSE',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => now(),
            ]);
            $setSelfRef($jid);

            $createJournal([
                'acc_id'         => $lastId,
                'journal_amount' => -1 * $total,
                'journal_details'=> 'Expense Opening Balance',
                'inv_id'         => 0,
                'item_id'        => 0,
                'ref_id'         => $jid,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'EXPENSE',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => now(),
            ]);
            break;
        }

        // 10 = Other Expenses
        case 10: {
            $jid = $createJournal([
                'acc_id'         => -1,
                'journal_amount' => $total,
                'journal_details'=> 'Other Expense Opening Balance',
                'inv_id'         => 0,
                'item_id'        => 0,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'OEXPENSE',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => now(),
            ]);
            $setSelfRef($jid);

            $createJournal([
                'acc_id'         => $lastId,
                'journal_amount' => -1 * $total,
                'journal_details'=> 'Other Expense Opening Balance',
                'inv_id'         => 0,
                'item_id'        => 0,
                'ref_id'         => $jid,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'OEXPENSE',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => now(),
            ]);
            break;
        }

        // 14 = Receivable Loans (A/R)
        case 14: {
            $jid = $createJournal([
                'acc_id'         => $lastId,
                'journal_amount' => $total,
                'journal_details'=> 'A / R Opening Balance',
                'inv_id'         => 0,
                'item_id'        => 0,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'R_LOAN',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => now(),
            ]);
            $setSelfRef($jid);

            $createJournal([
                'acc_id'         => 8, // contra
                'journal_amount' => -1 * $total,
                'journal_details'=> 'A / R Opening Balance',
                'inv_id'         => 0,
                'item_id'        => 0,
                'ref_id'         => $jid,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'R_LOAN',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => now(),
            ]);
            break;
        }

        // 15 = Payable Loans (A/P) OR 6 = Loans
        case 15:
        case 6: {
            $jid = $createJournal([
                'acc_id'         => 9, // contra
                'journal_amount' => $total,
                'journal_details'=> 'A / P Opening Balance',
                'inv_id'         => 0,
                'item_id'        => 0,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'VENDOR_PAY',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => now(),
            ]);
            $setSelfRef($jid);

            $createJournal([
                'acc_id'         => $lastId,
                'journal_amount' => -1 * $total,
                'journal_details'=> 'A / P Opening Balance',
                'inv_id'         => 0,
                'item_id'        => 0,
                'ref_id'         => $jid,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'VENDOR_PAY',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => now(),
            ]);
            break;
        }

        // 17 = Credit Card
        case 17: {
            $jid = $createJournal([
                'acc_id'         => $lastId,
                'journal_amount' => $total,
                'journal_details'=> 'Credit Card Opening Balance',
                'inv_id'         => 0,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'CREDIT',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => $ed,
            ]);
            $setSelfRef($jid);

            $createJournal([
                'acc_id'         => 6, // contra
                'journal_amount' => -1 * $total,
                'journal_details'=> 'Credit Card Opening Balance',
                'inv_id'         => 0,
                'ref_id'         => $jid,
                'currency_rate'  => 1,
                'currency_id'    => 1,
                'type'           => 'CREDIT',
                'time'      => now()->format('H:i:s'),
                'entry_date'     => $ed,
            ]);
            break;
        }

        default:
            // No special journals for other types
            break;
    }
}


}
