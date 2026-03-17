<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AccountJournalController extends Controller
{
    /**
     * Get all journal entries with optional filtering
     */
    public function index(Request $request)
    {
        $query = DB::table('account_journal as je')
            ->select([
                'je.journal_id',
                'je.ref_id',
                'je.user_id',
                'je.inv_id',
                'je.acc_id',
                'je.item_id',
                'je.journal_details',
                'je.currency_rate',
                'je.journal_amount',
                'je.currency_id',
                'je.entry_date',
                'je.type',
                'je.show_entry',
                'je.time',
                'je.item_type',
                'je.created_at',
                'je.updated_at',
                // Join account chart to get account name
                'ac.acc_name',
                'ac.acc_type',
            ])
            ->leftJoin('account_chart as ac', 'je.acc_id', '=', 'ac.acc_id')
            ->orderBy('je.entry_date', 'desc')
            ->orderBy('je.journal_id', 'desc');

        // Filter by date range
        if ($request->has('from_date')) {
            $query->where('je.entry_date', '>=', $request->input('from_date'));
        }

        if ($request->has('to_date')) {
            $query->where('je.entry_date', '<=', $request->input('to_date'));
        }

        // Filter by account
        if ($request->has('acc_id')) {
            $query->where('je.acc_id', $request->input('acc_id'));
        }

        // Filter by account name (search)
        if ($request->has('account_name')) {
            $query->where('ac.acc_name', 'like', '%' . $request->input('account_name') . '%');
        }

        // Filter by description
        if ($request->has('description')) {
            $query->where('je.journal_details', 'like', '%' . $request->input('description') . '%');
        }

        // Filter by type
        if ($request->has('type')) {
            $query->where('je.type', $request->input('type'));
        }

        // Filter by ref_id (to group related entries)
        if ($request->has('ref_id')) {
            $query->where('je.ref_id', $request->input('ref_id'));
        }

        // Pagination
        $perPage = $request->input('per_page', 50);
        $entries = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data' => $entries->items(),
            'pagination' => [
                'current_page' => $entries->currentPage(),
                'last_page' => $entries->lastPage(),
                'per_page' => $entries->perPage(),
                'total' => $entries->total(),
            ],
        ]);
    }

    /**
     * Get journal entries grouped by ref_id (for double-entry view)
     */
 public function getGroupedEntries(Request $request)
{
    $query = DB::table('journal_entries as je')
        ->select([
            'je.ref_id',
            'je.entry_date',
            'je.journal_details',
            'je.type',
            'je.created_at',
            DB::raw('GROUP_CONCAT(DISTINCT ac.acc_name ORDER BY je.journal_amount < 0 DESC SEPARATOR " / ") as accounts'),
            DB::raw('SUM(CASE WHEN je.journal_amount > 0 THEN je.journal_amount ELSE 0 END) as total_debit'),
            DB::raw('SUM(CASE WHEN je.journal_amount < 0 THEN ABS(je.journal_amount) ELSE 0 END) as total_credit'),
        ])
        ->leftJoin('account_chart as ac', 'je.acc_id', '=', 'ac.acc_id')
        ->groupBy('je.ref_id', 'je.entry_date', 'je.journal_details', 'je.type', 'je.created_at')
        ->orderBy('je.entry_date', 'desc')
        ->orderBy('je.ref_id', 'desc');
    
    // Default to current day if no date filters provided
    if (!$request->has('from_date') && !$request->has('to_date')) {
        $today = now()->format('Y-m-d');
        $query->whereDate('je.entry_date', $today);
    } else {
        // Apply filters
        if ($request->has('from_date')) {
            $query->where('je.entry_date', '>=', $request->input('from_date'));
        }
        if ($request->has('to_date')) {
            $query->where('je.entry_date', '<=', $request->input('to_date'));
        }
    }
    
    if ($request->has('type')) {
        $query->where('je.type', $request->input('type'));
    }
    
    $perPage = $request->input('per_page', 50);
    $entries = $query->paginate($perPage);
    
    return response()->json([
        'success' => true,
        'data' => $entries->items(),
        'pagination' => [
            'current_page' => $entries->currentPage(),
            'last_page' => $entries->lastPage(),
            'per_page' => $entries->perPage(),
            'total' => $entries->total(),
        ],
    ]);
}

    /**
     * Get details of a specific journal entry by ref_id
     */
    public function getEntryDetails($refId)
    {
        $entries = DB::table('account_journal as je')
            ->select([
                'je.*',
                'ac.acc_name',
                'ac.acc_type',
            ])
            ->leftJoin('account_chart as ac', 'je.acc_id', '=', 'ac.acc_id')
            ->where('je.ref_id', $refId)
            ->orderBy('je.journal_amount', 'desc') // Debit first, then credit
            ->get();

        if ($entries->isEmpty()) {
            return response()->json([
                'success' => false,
                'message' => 'Journal entry not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $entries,
        ]);
    }

    /**
     * Get journal summary/totals
     */
    public function getSummary(Request $request)
    {
        $query = DB::table('account_journal');

        // Apply date filters
        if ($request->has('from_date')) {
            $query->where('entry_date', '>=', $request->input('from_date'));
        }

        if ($request->has('to_date')) {
            $query->where('entry_date', '<=', $request->input('to_date'));
        }

        $summary = $query->select([
            DB::raw('SUM(CASE WHEN journal_amount > 0 THEN journal_amount ELSE 0 END) as total_debits'),
            DB::raw('SUM(CASE WHEN journal_amount < 0 THEN ABS(journal_amount) ELSE 0 END) as total_credits'),
            DB::raw('COUNT(DISTINCT ref_id) as total_entries'),
        ])->first();

        return response()->json([
            'success' => true,
            'data' => $summary,
        ]);
    }
}