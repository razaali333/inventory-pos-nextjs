<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\CustomerType as Type;
use Illuminate\Support\Facades\Validator;
use Illuminate\Http\JsonResponse;

class TypeController extends Controller
{
    public function index(): JsonResponse
    {
        $types = Type::orderBy('cust_type_code', 'asc')->get();
        return response()->json($types);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'cust_type_code' => 'required|string|max:20|unique:customer_types,cust_type_code',
            'cust_type_name' => 'required|string|max:255',
            'cust_type_isdefault' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = $request->only(['cust_type_code', 'cust_type_name', 'cust_type_isdefault']);
        if (!isset($data['cust_type_isdefault'])) {
            $data['cust_type_isdefault'] = false;
        }

        // Map to database column names (already aligned with request data)
        $mappedData = $data;

        if ($mappedData['cust_type_isdefault']) {
            Type::where('cust_type_isdefault', true)->update(['cust_type_isdefault' => false]);
        }

        $type = Type::create($mappedData);
        return response()->json($type, 201);
    }

    public function update(Request $request, string $code): JsonResponse
    {
        $type = Type::where('cust_type_code', $code)->firstOrFail();

        $validator = Validator::make($request->all(), [
            'cust_type_name' => 'required|string|max:255',
            'cust_type_isdefault' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = $request->only(['cust_type_name', 'cust_type_isdefault']);
        if (!isset($data['cust_type_isdefault'])) {
            $data['cust_type_isdefault'] = false;
        }

        if ($data['cust_type_isdefault']) {
            Type::where('cust_type_isdefault', true)->update(['cust_type_isdefault' => false]);
        }

        $type->update($data);
        return response()->json($type, 200);
    }

    public function destroy(string $code): JsonResponse
    {
        $type = Type::where('cust_type_code', $code)->firstOrFail();
        $type->delete();
        return response()->json(null, 204);
    }
}