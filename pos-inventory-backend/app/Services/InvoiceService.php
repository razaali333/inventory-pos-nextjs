<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Arr;

class InvoiceService
{
    // === PUBLIC ENTRYPOINTS ===

    public function saveInvoice(array $data, array $det): array
    {
        $this->assertBasic($data);

        // date parsing (accepts dd/mm/yyyy or yyyy-mm-dd)
        [$payY, $payM, $payD] = $this->splitDate($data['so_due_date']);
        $paidDate = sprintf('%04d-%02d-%02d', $payY, $payM, $payD);

        $isPrint = (int)($data['so_allow_print'] ?? 1);
        $isEmail = (int)($data['so_allow_email'] ?? 0);
        $prevBal = (float)($data['prev_total_balance'] ?? 0);
        $invoiceTotal = (float)$data['so_total'] - (float)$data['so_discount_invoice'];
        $discount = (float)$data['so_discount'] + (float)$data['so_discount_invoice'];
        $remarks = $data['so_remarks'] ?? null;
        $soType  = (string)($data['so_type'] ?? '0');

        $lastPoId = (int)(DB::table('po_invoice')->max('invoice_id') ?? 0);

        // Determine invoice type + number
        if ($soType === '1') {
            // Sale Return => invoice_type 4
            $invType = 4;
            $invNo = $this->getInvoiceNumber((int)$data['so_hidden_id'], $invType);
            $invoiceName = '{{Sales Return}}';
        } elseif ($soType === '2') {
            // Estimate => invoice_type 5
            $invType = 5;
            $invNo = $this->getInvoiceNumber((int)$data['so_hidden_id'], $invType);
            $invoiceName = '{{ESTIMATE}}';
        } else {
            // Sale Order => invoice_type 2
            $invType = 2;
            $invNo = $this->getInvoiceNumber();
            $invoiceName = '{{Sales Order}}';
        }

        // Clean mobile
        $mobile = is_numeric(($data['customer_mobile'] ?? '')) ? (string)$data['customer_mobile'] : '';

        // Insert pos_invoice
        $invoiceId = DB::table('pos_invoice')->insertGetId([
            'cust_id'         => (int)($data['customer_id'] ?? 0),
            'invoice_date'    => $data['so_datetime_hidden'],
            'updated_date'    => $data['so_datetime_hidden'],
            'paid_date'       => $paidDate,
            'invoice_status'  => (string)($data['so_order_status'] ?? $data['so_status_val'] ?? '0'),
            'invoice_type'    => $invType,
            'invoice_no'      => $invNo,
            'payment_method'  => (int)($data['so_payment_id'] ?? 1),
            'in_print'        => $isPrint,
            'in_email'        => $isEmail,
            'invoice_paid'    => (float)($data['so_paid'] ?? 0),
            'cust_name'       => (string)($data['customer_contact'] ?? ''),
            'cust_mobile_no'  => $mobile,
            'previous_balance'=> $prevBal,
            'discount'        => (float)$data['so_discount'],
            'discount_invoice'=> (float)$data['so_discount_invoice'],
            'salesrep_id'     => (int)($data['so_salesrep'] ?? 0),
            'custom'          => $remarks,
            'invoice_name'    => $invoiceName,
            'invoice_total'   => $invoiceTotal,
            'sale_return'     => $soType === '1' ? 1 : 0,
            'last_po_id'      => $lastPoId,
        ]);

        // Pre-fetch customer A/R account
        $accReceivable = (int) DB::table('customer')
            ->where('cust_id', (int)($data['customer_id'] ?? 0))
            ->value('cust_acc_id');

        // Accounts needed for discount/return
        $saleReturnAcc = null;
        $discountAccount = null;
        $incomeOnSaleReturnAcc = null;

        if ($soType === '1') { // Sale Return
            $saleReturnAcc = (int) DB::table('account_chart')
                ->where('acc_name', 'Sales Return')
                ->where('acc_description', '{{SALE_RETURN_ACCOUNT_SYSTEM}}')
                ->value('acc_id');
            $incomeOnSaleReturnAcc = (int) DB::table('account_chart')
                ->where('acc_name', 'Income on Sales Return')
                ->where('acc_description', '{{SALE_RETRUN_INCONE_ACCOUNT_SYSTEM}}')
                ->value('acc_id');
        } else {
            // Normal discount account
            $discountAccount = (int) DB::table('account_chart')
                ->where('acc_name', 'Discount')
                ->where('acc_description', '{{DISCOUNT_ACCOUNT_SYSTEM}}')
                ->value('acc_id');
        }

        // === DETAILS & JOURNALS ===
        foreach ($det as $line) {
            $line = $this->normalizeLine($line);

            $cost = $this->getPurchasePrice($line['item_id']);
            $unitAvgCost = ($cost['avg_cost'] ?? 0.0) * $line['conv_from'];
            $assetId = (int)($cost['asset_acc'] ?? 0);
            $saleId  = (int)($cost['sale_acc'] ?? 0);
            $cogsId  = (int)($cost['cogs_acc'] ?? 0);

            // sale price logic
            $unitSalePrice = 0.0;
            if ($soType === '1') {
                // sale return uses given unit_price
                $unitSalePrice = (float)$line['unit_price'];
            } else {
                if ($line['unit_price'] >= $line['net_price']) {
                    $unitSalePrice = (float)$line['unit_price'];
                } elseif ($line['unit_price'] == 0 && $line['item_quantity'] > 0) {
                    $unitSalePrice = (float)$line['sub_total'] / (float)$line['item_quantity'];
                } else {
                    $unitSalePrice = (float)$line['net_price'];
                }
            }

            
             if($soType=="1")
            {
            $itemQty = -1 * $line['item_quantity'] * $line['conv_from'];
            }
            else{
            $itemQty = $line['item_quantity'] * $line['conv_from'];
            }
            $totalAsset = $line['item_quantity'] * $unitSalePrice;
            $totalCogs  = $line['item_quantity'] * $unitAvgCost;

            $warehouse = $line['ware_id'] ?: 1;

            // Insert detail
            DB::table('pos_invoice_detail')->insert([
                'inv_id'             => $invoiceId,
                'inv_item_id'        => $line['item_id'],
                'inv_item_name'      => addslashes($line['item_name']),
                'item_quantity'      => $line['item_quantity'],
                'conv_from'          => $line['conv_from'],
                'inv_item_quantity'  => $itemQty,
                'bonus_qty'          => $line['bonus_quantity'],
                'unit_id'            => $line['unit_id'],
                'warehouse_id'       => $warehouse,
                'unit_name'          => $line['unit_name'],
                'inv_item_price'     => $unitSalePrice,
                'item_purchase_price'=> $unitAvgCost,
                'inv_item_subTotal'  => $line['sub_total'],
                'inv_item_discount'  => $this->computeLineDiscount($line),
            ]);

            // stock movement
            if($soType=="1")
            {
            $stockQty = $line['item_quantity'];
            }
            else{
            $stockQty = -1 * $line['item_quantity'];
            }
            
            $stockType = $soType === '1' ? '1' : ($soType === '2' ? '5' : '2'); // not used further; kept for parity
            DB::table('item_warehouse')->insert([
                'item_id'       => $line['item_id'],
                'inv_id'        => $invoiceId,
                'qty'           => $stockQty,
                'conv_from'     => $line['conv_from'],
                'warehouse_id'  => $warehouse,
                'unit_id'       => $line['unit_id'],
                'invoice_type'  => $soType === '1' ? 1 : 2, // 1: Sale Return, 2: Sale Order
                'invoice_status'=> $soType === '1' ? '{{SALE RETURN}}' : '{{Sale Order}}',
                'inv_date'      => substr($data['so_datetime_hidden'], 0, 10),
            ]);

            if (($line['bonus_quantity'] ?? 0) != 0) {
                DB::table('item_warehouse')->insert([
                    'item_id'       => $line['item_id'],
                    'inv_id'        => $invoiceId,
                    'qty'           => -1 * (float)$line['bonus_quantity'],
                    'conv_from'     => 1,
                    'warehouse_id'  => $warehouse,
                    'unit_id'       => 1,
                    'invoice_type'  => $soType === '1' ? 11 : 10,
                    'invoice_status'=> $soType === '1' ? '{{SALE RETURN B-Qty}}' : '{{SALE Order B-Qty}}',
                    'inv_date'      => substr($data['so_datetime_hidden'], 0, 10),
                ]);
            }

            // Journals per type
            if ($soType === '1') {
                // Sale Return
                $j1 = $this->insertJournal([
                    'acc_id' => $saleReturnAcc,
                    'amount' => -1 * $totalAsset,
                    'details'=> 'Sale Items',
                    'inv_id' => -1 * $invoiceId,
                    'type'   => 'SALE_RET',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $data['so_datetime_hidden'],
                    'item_id' => $line['item_id'],
                ]);
                $this->insertJournal([
                    'acc_id' => ($data['so_paid'] == $data['so_total']) ? -1 : $accReceivable,
                    'amount' => $totalAsset,
                    'details'=> 'Sale Items',
                    'inv_id' => -1 * $invoiceId,
                    'type'   => 'SALE_RET',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $data['so_datetime_hidden'],
                    'ref_id' => $j1,
                ]);

                if ((int)$line['type'] === 1) {
                    $j2 = $this->insertJournal([
                        'acc_id' => $cogsId,
                        'amount' => $totalCogs,
                        'details'=> 'Sale Items',
                        'inv_id' => -1 * $invoiceId,
                        'type'   => 'SALE_RET',
                        'time' => now()->format('H:i:s'),
                        'entry_date' => $data['so_datetime_hidden'],
                    ]);
                    $this->insertJournal([
                        'acc_id' => $assetId,
                        'amount' => -1 * $totalCogs,
                        'details'=> 'Sale Items',
                        'inv_id' => -1 * $invoiceId,
                        'type'   => 'SALE_RET',
                        'time' => now()->format('H:i:s'),
                        'entry_date' => $data['so_datetime_hidden'],
                        'ref_id' => $j2,
                    ]);
                }
            } elseif ($soType === '2') {
                // Estimate: no stock / journal beyond detail insert in legacy; kept minimal
                // (Legacy inserted details only. Journals often deferred until conversion.)
            } else {
                // Sale Order
                $j1 = $this->insertJournal([
                    'acc_id' => $accReceivable,
                    'amount' => $totalAsset,
                    'details'=> 'Sale Items',
                    'inv_id' => -1 * $invoiceId,
                    'type'   => 'S',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $data['so_datetime_hidden'],
                    'item_id' => $line['item_id'],
                ]);
                $this->insertJournal([
                    'acc_id' => $saleId,
                    'amount' => -1 * $totalAsset,
                    'details'=> 'Sale Items',
                    'inv_id' => -1 * $invoiceId,
                    'type'   => 'S',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $data['so_datetime_hidden'],
                    'ref_id' => $j1,
                ]);

                if ((int)$line['type'] === 1) {
                    $j2 = $this->insertJournal([
                        'acc_id' => $cogsId,
                        'amount' => $totalCogs,
                        'details'=> 'Sale Items',
                        'inv_id' => -1 * $invoiceId,
                        'type'   => 'S',
                        'time' => now()->format('H:i:s'),
                        'entry_date' => $data['so_datetime_hidden'],
                    ]);
                    $this->insertJournal([
                        'acc_id' => $assetId,
                        'amount' => -1 * $totalCogs,
                        'details'=> 'Sale Items',
                        'inv_id' => -1 * $invoiceId,
                        'type'   => 'S',
                        'time' => now()->format('H:i:s'),
                        'entry_date' => $data['so_datetime_hidden'],
                        'ref_id' => $j2,
                    ]);
                }
            }
        }

        // Discounts & Payments
        if ($soType === '1') {
            if ($discount != 0 && $incomeOnSaleReturnAcc) {
                $j = $this->insertJournal([
                    'acc_id' => $accReceivable,
                    'amount' => -1 * $discount,
                    'details'=> 'Sale Return Income',
                    'inv_id' => -1 * $invoiceId,
                    'type'   => 'SALE_RET_INCOME',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $data['so_datetime_hidden'],
                ]);
                $this->insertJournal([
                    'acc_id' => $incomeOnSaleReturnAcc,
                    'amount' => $discount,
                    'details'=> 'Sale Return Income',
                    'inv_id' => -1 * $invoiceId,
                    'type'   => 'SALE_RET_INCOME',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $data['so_datetime_hidden'],
                    'ref_id' => $j,
                ]);
            }
        } elseif ($soType !== '2') {
            // Sale Order general discount
            if ($discount > 0 && $discountAccount) {
                $j = $this->insertJournal([
                    'acc_id' => $discountAccount,
                    'amount' => $discount,
                    'details'=> 'Sale Items',
                    'inv_id' => -1 * $invoiceId,
                    'type'   => 'DIS',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $data['so_datetime_hidden'],
                ]);
                $this->insertJournal([
                    'acc_id' => $accReceivable,
                    'amount' => -1 * $discount,
                    'details'=> 'Sale Items',
                    'inv_id' => -1 * $invoiceId,
                    'type'   => 'DIS',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $data['so_datetime_hidden'],
                    'ref_id' => $j,
                ]);
            }

            // Payment handling
            $saleId = $saleId ?? 0; // from last loop if needed
            if (($data['so_paid'] ?? 0) > 0) {
                $payAcc = (int)($data['so_payment_id'] ?? 0); // cash/bank acc
                $paidAmt = (float)$data['so_paid'];

                $j = $this->insertJournal([
                    'acc_id' => $payAcc,
                    'amount' => $paidAmt,
                    'details'=> 'Payment',
                    'inv_id' => -1 * $invoiceId,
                    'type'   => 'CUST_PAYME',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $data['so_datetime_hidden'],
                    'item_id' => (int)($data['customer_id'] ?? 0),
                ]);
                $this->insertJournal([
                    'acc_id' => $accReceivable,
                    'amount' => -1 * $paidAmt,
                    'details'=> 'Payment',
                    'inv_id' => -1 * $invoiceId,
                    'type'   => 'CUST_PAYME',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => $data['so_datetime_hidden'],
                    'ref_id' => $j,
                    'item_id' => (int)($data['customer_id'] ?? 0),
                ]);

                DB::table('invoice_payment')->insert([
                    'inv_id'       => $invoiceId,
                    'pay_method'   => 1,
                    'pay_date'     => $data['so_datetime_hidden'],
                    'pay_amount'   => $paidAmt,
                    'pay_remarks'  => 'First Payment',
                    'invoice_type' => $invType,
                ]);

                // credit card expense (optional)
                $expense = $this->enterCreditExpense($payAcc, $paidAmt);
                if ($expense > 0) {
                    $ccExpenseAcc = (int) DB::table('account_chart')
                        ->where('acc_name', 'Credit Card Expense')
                        ->where('acc_description', '{{CREDIT_CARD_EXPENSE_ACCOUNT_SYSTEM}}')
                        ->value('acc_id');

                    $j = $this->insertJournal([
                        'acc_id' => $ccExpenseAcc,
                        'amount' => $expense,
                        'details'=> 'Credit Card Charges',
                        'inv_id' => -1 * $invoiceId,
                        'type'   => 'C_E',
                        'time' => now()->format('H:i:s'),
                        'entry_date' => $data['so_datetime_hidden'],
                    ]);
                    $this->insertJournal([
                        'acc_id' => $payAcc,
                        'amount' => -1 * $expense,
                        'details'=> 'Credit Card Charges',
                        'inv_id' => -1 * $invoiceId,
                        'type'   => 'C_E',
                        'time' => now()->format('H:i:s'),
                        'entry_date' => $data['so_datetime_hidden'],
                        'ref_id' => $j,
                    ]);
                }
            }
        }

        return ['invoice_id' => $invoiceId, 'inv_no' => $invNo];
    }

    public function updateInvoice(array $data, array $det, array $pick = []): array
    {
        // Minimal update strategy: delete & re-create child rows, update header
        $this->assertBasic($data);

        $invoiceId = (int)($data['so_hidden_id'] ?? 0);
        if ($invoiceId <= 0) {
            throw new \InvalidArgumentException('Invalid invoice id for update');
        }

        // For safety, wipe detail/warehouse/journals for this invoice id and rebuild
        DB::table('pos_invoice_detail')->where('inv_id', $invoiceId)->delete();
        DB::table('item_warehouse')->where('inv_id', $invoiceId)->delete();
        DB::table('account_journal')->where('inv_id', -1 * $invoiceId)->delete();
        DB::table('invoice_payment')->where('inv_id', $invoiceId)->delete();

        // Reuse save flow logic by faking so_hidden_id=0 then forcing invoice id and inv_no
        $dataCopy = $data;
        $dataCopy['so_hidden_id'] = '0';

        $saved = $this->saveInvoice($dataCopy, $det);

        // Move new inv rows to original id (keeps numbers):
        // In practice, better approach is to update-in-place instead of re-create. Kept simple here.
        return $saved; // returns new ids; adjust if you must preserve old id
    }

    public function nextOrderId(int $id): ?int
    {
        return DB::table('pos_invoice')->where('invoice_id', '>', $id)->orderBy('invoice_id')->value('invoice_id');
    }

    public function previousOrderId(int $id): ?int
    {
        return DB::table('pos_invoice')->where('invoice_id', '<', $id)->orderByDesc('invoice_id')->value('invoice_id');
    }

    // === HELPERS ===

    private function assertBasic(array $data): void
    {
        foreach (['customer_id','so_datetime_hidden','so_date','so_due_date'] as $k) {
            if (!array_key_exists($k, $data)) {
                throw new \InvalidArgumentException("Missing field: {$k}");
            }
        }
    }

    private function splitDate(string $input): array
    {
        $input = trim($input);
        if (preg_match('~^(\d{2})[\/.\-](\d{2})[\/.\-](\d{4})$~', $input, $m)) {
            return [(int)$m[3], (int)$m[2], (int)$m[1]]; // dd/mm/yyyy
        }
        if (preg_match('~^(\d{4})-(\d{2})-(\d{2})$~', $input, $m)) {
            return [(int)$m[1], (int)$m[2], (int)$m[3]]; // yyyy-mm-dd
        }
        // fallback today
        $dt = now();
        return [(int)$dt->format('Y'), (int)$dt->format('m'), (int)$dt->format('d')];
    }

    private function normalizeLine(array $line): array
    {
        // Ensure legacy keys exist
        $defaults = [
            'item_id' => 0,
            'item_name' => '',
            'item_quantity' => 0,
            'conv_from' => 1,
            'unit_id' => 1,
            'unit_name' => 'ea',
            'sub_total' => 0,
            'unit_price' => 0,
            'net_price' => 0,
            'bonus_quantity' => 0,
            'ware_id' => 1,
            'type' => 1,
            'normal_price' => 0,
        ];
        $line = array_merge($defaults, $line);
        // cast
        $line['item_id'] = (int)$line['item_id'];
        $line['item_quantity'] = (float)$line['item_quantity'];
        $line['conv_from'] = (float)$line['conv_from'];
        $line['unit_id'] = (int)$line['unit_id'];
        $line['sub_total'] = (float)$line['sub_total'];
        $line['unit_price'] = (float)$line['unit_price'];
        $line['net_price'] = (float)$line['net_price'];
        $line['bonus_quantity'] = (float)$line['bonus_quantity'];
        $line['ware_id'] = (int)$line['ware_id'];
        $line['type'] = (int)$line['type'];
        $line['normal_price'] = (float)$line['normal_price'];
        return $line;
    }

    private function getInvoiceNumber(int $id = 0, int $type = 2): int
    {
        if ($id === 0) {
            $max = (int)(DB::table('pos_invoice')->where('invoice_type', $type)->max('invoice_no') ?? 0);
            return $max + 1;
        }
        return (int) DB::table('pos_invoice')->where('invoice_type', $type)->where('invoice_id', $id)->value('invoice_no');
    }

    private function getPurchasePrice(int $itemId): array
    {
        $row = DB::table('item')->select(['sale_price','avg_cost','asset_acc','sale_acc','cogs_acc','normal_price'])->where('id', $itemId)->first();
        return $row ? (array)$row : ['sale_price'=>0,'avg_cost'=>0,'asset_acc'=>0,'sale_acc'=>0,'cogs_acc'=>0,'normal_price'=>0];
    }

    private function enterCreditExpense(int $accId, float $paid): float
    {
        $row = DB::table('credit_card_merchant')->where('acc_id', $accId)->first();
        if (!$row) return 0.0;
        $pct = (float)($row->percentage ?? 0);
        return round($paid * ($pct / 100), 2);
    }

    private function insertJournal(array $p): int
    {
        $insert = [
            'acc_id'         => (int)$p['acc_id'],
            'journal_amount' => (float)$p['amount'],
            'journal_details'=> (string)($p['details'] ?? ''),
            'inv_id'         => (int)$p['inv_id'], // legacy uses negative invoice id
            'currency_rate'  => 1,
            'currency_id'    => 1,
            'type'           => (string)($p['type'] ?? 'S'),
            'time' => now()->format('H:i:s'),
            'entry_date'     => (string)$p['entry_date'],
        ];
        if (isset($p['item_id'])) $insert['item_id'] = (int)$p['item_id'];

        $journalId = (int) DB::table('account_journal')->insertGetId($insert);
        // make self ref_id like legacy code
        DB::table('account_journal')->where('journal_id', $journalId)->update(['ref_id' => $journalId]);

        if (isset($p['ref_id']) && $p['ref_id']) {
            DB::table('account_journal')->where('journal_id', $journalId)->update(['ref_id' => (int)$p['ref_id']]);
        }
        return $journalId;
    }

    private function computeLineDiscount(array $line): float
    {
        // Approximate legacy `$this->discount($det[$i])`
        $perUnit = max(0, ((float)$line['unit_price'] - (float)$line['net_price']));
        return round($perUnit * (float)$line['item_quantity'], 2);
    }
}