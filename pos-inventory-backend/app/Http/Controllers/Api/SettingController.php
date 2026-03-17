<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    /** GET /api/settings/{group}  ->  { group, data: { k: v, ... } } */
    public function showGroup(string $group)
    {
        $rows = Setting::where('group', $group)->get(['key', 'value']);

        $data = [];
        foreach ($rows as $row) {
            // value is cast to array; unwrap scalars
            $data[$row->key] = $row->value;
        }

        return response()->json(['group' => $group, 'data' => $data]);
    }

    /**
     * PUT /api/settings/{group}
     * Body: { k1: any, k2: any, ... }
     * Upserts keys in the group. (Does NOT delete missing keys.)
     */
    public function updateGroup(Request $request, string $group)
    {
        $payload = $request->all();

        if (!is_array($payload)) {
            return response()->json(['ok' => false, 'error' => 'Invalid payload'], 422);
        }

        foreach ($payload as $key => $value) {
            // Everything stored as JSON; scalar values are fine too
            Setting::updateOrCreate(
                ['group' => $group, 'key' => $key],
                ['value' => $value]
            );
        }

        return response()->json(['ok' => true]);
    }
}
