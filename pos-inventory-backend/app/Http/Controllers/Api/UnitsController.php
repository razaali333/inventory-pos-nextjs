<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Unit;
use App\Models\Units;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Http\JsonResponse;

class UnitsController extends Controller
{

    // Get all units
    public function index(): JsonResponse
    {
        $units = Units::all();
        return response()->json($units, 200);
    }
    /**
     * Add a new unit of measurement.
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function store(Request $request): JsonResponse
    {
        // Validate the request
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|min:1|max:50|unique:units,name',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors' => $validator->errors(),
            ], 422);
        }

        try {
            // Create the unit
            $unit = Units::create([
                'name' => trim($request->input('name')),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Unit created successfully',
                'data' => [
                    'id' => $unit->id,
                    'name' => $unit->name,
                ],
            ], 201);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create unit',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    public function update(Request $request, $id): JsonResponse
    {
        // Find the unit by ID
        $unit = Units::find($id);
        if (!$unit) {
            return response()->json([
                'success' => false,
                'message' => 'Unit not found',
            ], 404);
        }

        // Validate the request
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|min:1|max:50|unique:units,name,' . $id,
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors' => $validator->errors(),
            ], 422);
        }

        try {
            // Update the unit
            $unit->name = trim($request->input('name'));
            $unit->save();

            return response()->json([
                'success' => true,
                'message' => 'Unit updated successfully',
                'data' => [
                    'id' => $unit->id,
                    'name' => $unit->name,
                ],
            ], 200);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update unit',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    // Delete a unit
    public function destroy($id): JsonResponse
    {
        // Find the unit by ID
        $unit = Units::find($id);
        if (!$unit) {
            return response()->json([
                'success' => false,
                'message' => 'Unit not found',
            ], 404);
        }

        try {
            // Delete the unit
            $unit->delete();

            return response()->json([
                'success' => true,
                'message' => 'Unit deleted successfully',
            ], 200);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete unit',
                'error' => $e->getMessage(),
            ], 500);
        }
    }
}