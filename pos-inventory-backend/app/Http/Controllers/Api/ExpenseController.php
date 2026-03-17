<?php
// app/Http/Controllers/ExpenseController.php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\JournalService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ExpenseController extends Controller
{
    public function __construct(private JournalService $journal) {}

    /**
     * Store an expense: mirrors legacy saveExpense() behavior.
     * Expects JSON like:
     * {
     *   "R_caccount_id": 55,            // expense account id
     *   "payment_method": 3,            // cash/bank account id
     *   "payment_type": "1",            // "1" = normal expense (cash/bank -, expense +)
     *   "paid_total": 150.75,
     *   "payment_remarks": "Taxi fare",
     *   "payment_paid_date": "06-09-2025",  // dd-MM-yyyy (also supports d/m/Y, yyyy-MM-dd)
     *   "payment_time": "14:25"             // HH:mm or HH:mm:ss
     * }
     */
    public function store(Request $request)
    {
        $data = $request->validate([
            'R_caccount_id'     => ['required', 'integer'],            // expense account
            'payment_method'    => ['required', 'integer'],            // cash/bank account
            'payment_type'      => ['required', Rule::in(['1','2'])],  // 1 or 2 (reverse)
            'paid_total'        => ['required', 'numeric', 'gt:0'],
            'payment_remarks'   => ['nullable', 'string', 'max:1000'],
            'payment_paid_date' => ['required', 'string'],             // we'll parse formats
            'payment_time'      => ['nullable', 'string'],             // HH:mm or HH:mm:ss
        ]);

        $result = $this->journal->saveExpense($data);

        return response()->json([
            'success' => true,
            'ref_id'  => $result['ref_id'],
            'lines'   => $result['journal_ids'],
        ], 201);
    }
}
