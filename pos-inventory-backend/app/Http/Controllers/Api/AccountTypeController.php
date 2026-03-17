<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AccountType;
use Illuminate\Http\Request;

class AccountTypeController extends Controller
{
     public function index(Request $request)
    {
        $q = AccountType::query()->select('acc_type_id', 'acc_type_name', 'acc_type_status');

        if ($request->has('active')) {
            $q->where('acc_type_status', (bool) $request->boolean('active'));
        }

        if ($s = $request->query('search')) {
            $q->where('acc_type_name', 'like', "%{$s}%");
        }

        $sort  = in_array($request->query('sort'), ['acc_type_name','created_at']) ? $request->query('sort') : 'acc_type_name';
        $order = $request->query('order') === 'desc' ? 'desc' : 'asc';

        $types = $q->orderBy($sort, $order)->get();

        // Return a lean payload that is easy for your UI
        return response()->json([
            'data' => $types,
            'meta' => [
                'count' => $types->count(),
            ],
        ]);
    }
}
