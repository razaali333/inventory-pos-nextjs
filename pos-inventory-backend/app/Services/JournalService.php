<?php
// app/Services/JournalService.php

namespace App\Services;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class JournalService
{
    /**
     * Legacy "saveExpense" double-entry:
     * payment_type "1":
     *   - Insert row for payment_method with -amount
     *   - Insert row for R_caccount_id (expense) with +amount
     * payment_type "2" (reverse):
     *   - payment_method +amount
     *   - expense       -amount
     *
     * Both rows share ref_id = first inserted journal_id.
     */
    public function saveExpense(array $data): array
    {
        $expenseAccId  = (int) $data['R_caccount_id'];  // expense account
        $methodAccId   = (int) $data['payment_method']; // cash/bank account
        $paymentType   = (string) $data['payment_type']; // "1" or "2"
        $amount        = (float) $data['paid_total'];
        $remarks       = (string) ($data['payment_remarks'] ?? '');
        $entryDate     = $this->parseDateTime($data['payment_paid_date'] ?? '', $data['payment_time'] ?? '');

        // Determine signs for the two legs based on payment_type
        // type "1": method -amount, expense +amount
        // type "2": method +amount, expense -amount
        [$methodSign, $expenseSign] = $paymentType === '2' ? [1, -1] : [-1, 1];

        return DB::transaction(function () use (
            $methodAccId, $expenseAccId, $methodSign, $expenseSign, $amount, $remarks, $entryDate
        ) {
            // 1) Insert payment_method leg
            $firstId = DB::table('account_journal')->insertGetId([
                'acc_id'          => $methodAccId,
                'journal_amount'  => $methodSign * $amount,
                'journal_details' => $remarks,
                'inv_id'          => 0,
                'currency_rate'   => 1,
                'currency_id'     => 1,
                'type'            => 'EXPENSE',
                'time'            => now()->format('H:i:s'),
                'entry_date'      => $entryDate,    // Y-m-d H:i:s
            ]);

            // ref_id points to the first line
            DB::table('account_journal')->where('journal_id', $firstId)->update(['ref_id' => $firstId]);

            // 2) Insert expense leg
            $secondId = DB::table('account_journal')->insertGetId([
                'acc_id'          => $expenseAccId,
                'journal_amount'  => $expenseSign * $amount,
                'journal_details' => $remarks,
                'inv_id'          => 0,
                'ref_id'          => $firstId,
                'currency_rate'   => 1,
                'currency_id'     => 1,
                'type'            => 'EXPENSE',
                'time'            => now()->format('H:i:s'),
                'entry_date'      => $entryDate,
            ]);

            // (optional) If you had a salesRepEntry($data,$firstId), call it here.

            return [
                'ref_id'      => $firstId,
                'journal_ids' => [$firstId, $secondId],
            ];
        });
    }

    /**
     * Accepts various formats for date and time, returns Y-m-d H:i:s
     */
    private function parseDateTime(string $date, string $time = ''): string
    {
        $date = trim($date);
        $time = trim($time);

        // Normalize time
        if ($time === '') {
            $time = now()->format('H:i:s');
        } elseif (preg_match('/^\d{2}:\d{2}$/', $time)) {
            $time .= ':00';
        }

        $candidates = [
            'd-m-Y', 'd/m/Y', 'Y-m-d',
        ];
        foreach ($candidates as $fmt) {
            try {
                $dt = Carbon::createFromFormat("$fmt H:i:s", "$date $time", config('app.timezone'));
                return $dt->format('Y-m-d H:i:s');
            } catch (\Throwable $e) { /* try next */ }
        }

        // Fallback to Carbon parse
        try {
            return Carbon::parse("$date $time", config('app.timezone'))->format('Y-m-d H:i:s');
        } catch (\Throwable $e) {
            return now()->format('Y-m-d H:i:s');
        }
    }
}
