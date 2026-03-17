<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CustomerGroup;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Http\JsonResponse;
class CustomerGroupController extends Controller
{
public function index(): JsonResponse
    {
        $groups = CustomerGroup::orderBy('cust_group_code', 'asc')->get();
        return response()->json($groups);
    }    
public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'cust_group_code' => 'required|string|max:20|unique:customer_groups,cust_group_code',
            'cust_group_name' => 'required|string|max:255',
            'cust_group_isdefault' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = $request->only(['cust_group_code', 'cust_group_name', 'cust_group_isdefault']);
        if (!isset($data['cust_group_isdefault'])) {
            $data['cust_group_isdefault'] = false;
        }

        // Map to database column names
        $mappedData = [
            'cust_group_code' => $data['cust_group_code'],
            'cust_group_name' => $data['cust_group_name'],
            'cust_group_isdefault' => $data['cust_group_isdefault'],
        ];

        // Handle setting only one group as default
        if ($mappedData['cust_group_isdefault']) {
            CustomerGroup::where('cust_group_isdefault', true)->update(['cust_group_isdefault' => false]);
        }

        $customerGroup = CustomerGroup::create($mappedData);

        return response()->json($customerGroup, 201);
    }
public function update(Request $request, string $code): JsonResponse
    {
        $group = CustomerGroup::where('cust_group_code', $code)->firstOrFail();

        $validator = Validator::make($request->all(), [
            'cust_group_name' => 'required|string|max:255',
            'cust_group_isdefault' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = $request->only(['cust_group_name', 'cust_group_isdefault']);
        if (!isset($data['cust_group_isdefault'])) {
            $data['cust_group_isdefault'] = false;
        }

        // Map to database column names
        $mappedData = [
            'cust_group_name' => $data['cust_group_name'],
            'cust_group_isdefault' => $data['cust_group_isdefault'],
        ];

        // Handle setting only one group as default
        if ($mappedData['cust_group_isdefault']) {
            CustomerGroup::where('cust_group_isdefault', true)->update(['cust_group_isdefault' => false]);
        }

        $group->update($mappedData);

        return response()->json($group, 200);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $code): JsonResponse
    {
        $group = CustomerGroup::where('cust_group_code', $code)->firstOrFail();

        if ($group->cust_group_isdefault) {
            return response()->json(['error' => 'Cannot delete the default group.'], 403);
        }

        $group->delete();

        return response()->json(null, 204);
    }

}
