<?php

namespace App\Services;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class AccountRegisterServiceExpense
{
    /**
     * Equivalent of getRegisterList4($data).
     * Returns rows shaped like:
     * ['journal_id','acc_name','ref_id','details','entry_date','journal_amount']
     */
    public function fetchRegisterRows(array $data): array
    {
        $accountId = (int)($data['account_id'] ?? 0);

        $q = DB::table('account_journal as aj')
            ->leftJoin('account_chart as ac', 'ac.acc_id', '=', 'aj.acc_id')
            ->where('aj.acc_id', $accountId);

        if (!empty($data['start_date']) && !empty($data['end_date'])) {
            $start = Carbon::parse($data['start_date'])->startOfDay();
            $end   = Carbon::parse($data['end_date'])->addDay()->startOfDay(); // < end + 1 day
            $q->where('aj.entry_date', '>=', $start)
              ->where('aj.entry_date', '<', $end);
        }

        $rows = $q->orderBy('aj.entry_date')
                  ->orderBy('aj.journal_id')
                  ->select([
                      'ac.acc_name',
                      'aj.journal_id',
                      'aj.ref_id',
                      'aj.journal_details',
                      'aj.entry_date',
                      'aj.journal_amount',
                      'aj.acc_id',
                  ])
                  ->get();

        // Find counterpart (paired) journal rows by ref_id (different account)
        $refIds = $rows->pluck('ref_id')->filter()->unique()->values();
        $pairs  = collect();

        if ($refIds->isNotEmpty()) {
            $pairs = DB::table('account_journal as aj')
                ->leftJoin('account_chart as ac', 'ac.acc_id', '=', 'aj.acc_id')
                ->whereIn('aj.ref_id', $refIds)
                ->where('aj.acc_id', '!=', $accountId)
                ->orderBy('aj.journal_id') // deterministic
                ->select([
                    'aj.ref_id',
                    'aj.journal_id',       // <-- this is the "paired" journal_id you used
                    'ac.acc_name as pair_acc_name',
                ])
                ->get()
                ->keyBy('ref_id');
        }

        // Shape output to match your original $register_accounts rows
        $out = [];
        foreach ($rows as $r) {
            $pair = $pairs->get($r->ref_id);
            $out[] = [
                'journal_id'     => $pair->journal_id ?? $r->journal_id, // mimic your original
                'acc_name'       => $r->acc_name,                        // (you used current acc_name)
                'ref_id'         => $r->ref_id,
                'details'        => $r->journal_details,
                'entry_date'     => $r->entry_date,
                'journal_amount' => (float)$r->journal_amount,
            ];
        }

        return $out;
    }

    /**
     * Equivalent of getPreviousRow4($data).
     * Returns object with ->acc_name and ->pre_total (sum of journal_amount before start_date).
     */
    public function fetchPreviousRow(array $data): ?object
{
    $accountId = (int)($data['account_id'] ?? 0);

    // 1) Get the account name (no grouping issues)
    $accName = DB::table('account_chart')
        ->where('acc_id', $accountId)
        ->value('acc_name');

    // 2) Sum the journal amounts before the start date
    $sumQuery = DB::table('account_journal')
        ->where('acc_id', $accountId);

    // For "previous balance" you only need start_date
    if (!empty($data['start_date'])) {
        $start = Carbon::parse($data['start_date'])->startOfDay();
        $sumQuery->where('entry_date', '<', $start);
    }

    $preTotal = (float) $sumQuery->sum('journal_amount');

    return (object)[
        'acc_name'  => $accName,
        'pre_total' => $preTotal,
    ];
}


    /**
     * Full builder that reproduces your register array (including Previous Balance & running balance).
     */
    public function buildRegister(array $data): array
    {
        $rows   = $this->fetchRegisterRows($data);
        $preRow = $this->fetchPreviousRow($data);

        $register = [];
        $balance  = 0.0;
        $dateFormat = 'd/m/Y'; // replace with your preferred format

        // Previous Balance row (only if non-zero like in your code)
        if ($preRow && $preRow->pre_total !== null && (float)$preRow->pre_total != 0.0) {
            $sdate = !empty($data['start_date'])
                ? Carbon::parse($data['start_date'])->format($dateFormat)
                : '';

            $register[] = [
                'id'       => '',
                'payee'    => $preRow->acc_name,
                'acc_id'   => '',
                'number'   => '',
                'ref_id'   => '',
                'date'     => $sdate,
                'account'  => $preRow->acc_name . ' Account',
                'detail'   => 'Previous Balance',
                'increase' => '',
                'decrease' => '',
                'balance'  => (float)$preRow->pre_total,
            ];

            $balance = (float)$preRow->pre_total;
        }

        // Rows (using your sign/increase/decrease logic)
        foreach ($rows as $r) {
            $amount   = -1 * (float)$r['journal_amount'];
            $increase = $amount < 0 ? -1 * $amount : 0.0;
            $decrease = $amount > 0 ? $amount       : 0.0;

            $balance = $balance + $increase - $decrease;

            $register[] = [
                'id'       => $r['journal_id'],
                'payee'    => $r['acc_name'],
                'number'   => '',
                'ref_id'   => $r['ref_id'],
                'date'     => Carbon::parse($r['entry_date'])->format($dateFormat),
                'detail'   => $r['details'],
                'account'  => $r['acc_name'] . ' Account',
                'increase' => $increase == 0.0 ? '' : $increase,
                'decrease' => $decrease == 0.0 ? '' : $decrease,
                'balance'  => $balance,
            ];
        }

        return ['register' => $register];
    }
}
