<?php

namespace App\Services\Reports;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class AccountsReportService
{
    /**
     * Make the cutoff that emulates: j.entry_date < 'end_date' + interval 1 day
     * Returns Y-m-d string.
     */
    private function cutoffNextDay(string|Carbon $end): string
    {
        if ($end instanceof Carbon) {
            return $end->copy()->addDay()->toDateString();
        }
        // $end expected as d-m-Y from UI
        return Carbon::createFromFormat('d-m-Y', $end)->addDay()->toDateString();
    }

    /**
     * ===== ASSETS =====
     * Legacy: head_id = 1, sum(j.journal_amount) grouped by account
     */
    public function getAssets(string|Carbon $end): array
    {
        $cutoff = $this->cutoffNextDay($end);

        $rows = DB::table('account_journal as j')
            ->leftJoin('account_chart as acc', 'acc.acc_id', '=', 'j.acc_id')
            ->leftJoin('account_type as acc_type', 'acc_type.acc_type_id', '=', 'acc.acc_type_id')
            ->leftJoin('account_heads as acc_head', 'acc_head.acc_head_id', '=', 'acc_type.head_id')
            ->where('acc_head.acc_head_id', 1) // ASSETS
            ->where('j.entry_date', '<', $cutoff)
            ->selectRaw('SUM(j.journal_amount) AS amount, acc.acc_name AS account_name, acc.acc_type_id AS type_id, acc.acc_id')
            ->groupBy('acc.acc_id', 'acc.acc_name', 'acc.acc_type_id')
            ->get();

        return $rows->map(fn ($r) => [
            'amount'       => (float) ($r->amount ?? 0),
            'account_name' => (string) $r->account_name,
            'type_id'      => (int) $r->type_id,
        ])->toArray();
    }

    /**
     * ===== LIABILITIES =====
     * Legacy: head_id = 2, sum(j.journal_amount) grouped by account
     */
    public function getLiabilities(string|Carbon $end): array
    {
        $cutoff = $this->cutoffNextDay($end);

        $rows = DB::table('account_journal as j')
            ->leftJoin('account_chart as acc', 'acc.acc_id', '=', 'j.acc_id')
            ->leftJoin('account_type as acc_type', 'acc_type.acc_type_id', '=', 'acc.acc_type_id')
            ->leftJoin('account_heads as acc_head', 'acc_head.acc_head_id', '=', 'acc_type.head_id')
            ->where('acc_head.acc_head_id', 2) // LIABILITIES
            ->where('j.entry_date', '<', $cutoff)
            ->selectRaw('SUM(j.journal_amount) AS amount, acc.acc_name AS account_name, acc.acc_type_id AS type_id, acc.acc_id')
            ->groupBy('acc.acc_id', 'acc.acc_name', 'acc.acc_type_id')
            ->get();

        return $rows->map(fn ($r) => [
            'amount'       => (float) ($r->amount ?? 0),
            'account_name' => (string) $r->account_name,
            'type_id'      => (int) $r->type_id,
        ])->toArray();
    }

    /**
     * ===== EQUITY =====
     * Legacy: head_id = 3, sum(j.journal_amount) grouped by account
     */
    public function getEquity(string|Carbon $end): array
    {
        $cutoff = $this->cutoffNextDay($end);

        $rows = DB::table('account_journal as j')
            ->leftJoin('account_chart as acc', 'acc.acc_id', '=', 'j.acc_id')
            ->leftJoin('account_type as acc_type', 'acc_type.acc_type_id', '=', 'acc.acc_type_id')
            ->leftJoin('account_heads as acc_head', 'acc_head.acc_head_id', '=', 'acc_type.head_id')
            ->where('acc_head.acc_head_id', 3) // EQUITY
            ->where('j.entry_date', '<', $cutoff)
            ->selectRaw('SUM(j.journal_amount) AS amount, acc.acc_name AS account_name, acc.acc_id')
            ->groupBy('acc.acc_id', 'acc.acc_name')
            ->get();

        return $rows->map(fn ($r) => [
            'amount'       => (float) ($r->amount ?? 0),
            'account_name' => (string) $r->account_name,
            // type_id not needed by legacy equity call; omit for parity.
        ])->toArray();
    }

    /**
     * ===== NET INCOME =====
     * Legacy: income(type_id=4) + expense(type_id=5) + cogs(type_id=7) [+ sale return 0]
     * Uses the same cutoff < end_date+1day
     */
    public function getNetIncome(string|Carbon $end): float
    {
        $cutoff = $this->cutoffNextDay($end);

        $income = DB::table('account_journal as j')
            ->leftJoin('account_chart as acc', 'acc.acc_id', '=', 'j.acc_id')
            ->leftJoin('account_type as acc_type', 'acc_type.acc_type_id', '=', 'acc.acc_type_id')
            ->where('acc_type.acc_type_id', 4) // INCOME
            ->where('j.entry_date', '<', $cutoff)
            ->selectRaw('SUM(j.journal_amount) AS amount')
            ->value('amount');

        $expense = DB::table('account_journal as j')
            ->leftJoin('account_chart as acc', 'acc.acc_id', '=', 'j.acc_id')
            ->leftJoin('account_type as acc_type', 'acc_type.acc_type_id', '=', 'acc.acc_type_id')
            ->where('acc_type.acc_type_id', 5) // EXPENSE
            ->where('j.entry_date', '<', $cutoff)
            ->selectRaw('SUM(j.journal_amount) AS amount')
            ->value('amount');

        $cogs = DB::table('account_journal as j')
            ->leftJoin('account_chart as acc', 'acc.acc_id', '=', 'j.acc_id')
            ->leftJoin('account_type as acc_type', 'acc_type.acc_type_id', '=', 'acc.acc_type_id')
            ->where('acc_type.acc_type_id', 7) // COGS
            ->where('j.entry_date', '<', $cutoff)
            ->selectRaw('SUM(j.journal_amount) AS amount')
            ->value('amount');

        $income  = (float) ($income  ?? 0);
        $expense = (float) ($expense ?? 0);
        $cogs    = (float) ($cogs    ?? 0);
        $saleReturn = 0.0; // legacy kept this for future use

        // Match legacy: just add raw sums (signs already embedded in journal_amount if needed)
        return $income + $expense + $cogs + $saleReturn;
    }
}
