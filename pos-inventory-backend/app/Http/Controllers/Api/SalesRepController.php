<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SalesRep;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SalesRepController extends Controller
{
    /**
     * Get all sales reps
     */
    public function index(Request $request)
    {
        try {
            $query = SalesRep::query();
            
            // Optional filtering by name
            if ($request->has('name') && $request->name) {
                $query->where('salesrep_name', 'like', '%' . $request->name . '%');
            }
            
            // Optional filtering by status
            if ($request->has('status')) {
                $query->where('salesrep_status', $request->status);
            }
            
            $salesReps = $query->orderBy('salesrep_name')->get();
            
            return response()->json([
                'success' => true,
                'data' => $salesReps
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch sales reps: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Store a new sales rep
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'salesrep_name' => 'required|string|max:255',
            'salesrep_title' => 'nullable|string|max:100',
            'salesrep_phone' => 'nullable|string|max:50',
            'salesrep_mobile' => 'nullable|string|max:50',
            'salesrep_mobile2' => 'nullable|string|max:50',
            'salesrep_email' => 'nullable|email|max:100',
            'salesrep_address' => 'nullable|string|max:500',
            'salesrep_status' => 'nullable|boolean',
        ]);

        DB::beginTransaction();
        try {
            // Set default status to active if not provided
            if (!isset($validated['salesrep_status'])) {
                $validated['salesrep_status'] = 1;
            }
            
            $salesRep = SalesRep::create($validated);
            
            DB::commit();
            
            return response()->json([
                'success' => true,
                'message' => 'Sales rep created successfully',
                'data' => $salesRep
            ], 201);
        } catch (\Exception $e) {
            DB::rollback();
            return response()->json([
                'success' => false,
                'message' => 'Failed to create sales rep: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Show a single sales rep
     */
    public function show($id)
    {
        try {
            $salesRep = SalesRep::findOrFail($id);
            
            return response()->json([
                'success' => true,
                'data' => $salesRep
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Sales rep not found'
            ], 404);
        }
    }

    /**
     * Update a sales rep
     */
    public function update(Request $request, $id)
    {
        $validated = $request->validate([
            'salesrep_name' => 'required|string|max:255',
            'salesrep_title' => 'nullable|string|max:100',
            'salesrep_phone' => 'nullable|string|max:50',
            'salesrep_mobile' => 'nullable|string|max:50',
            'salesrep_mobile2' => 'nullable|string|max:50',
            'salesrep_email' => 'nullable|email|max:100',
            'salesrep_address' => 'nullable|string|max:500',
            'salesrep_status' => 'nullable|boolean',
        ]);

        DB::beginTransaction();
        try {
            $salesRep = SalesRep::findOrFail($id);
            $salesRep->update($validated);
            
            DB::commit();
            
            return response()->json([
                'success' => true,
                'message' => 'Sales rep updated successfully',
                'data' => $salesRep
            ]);
        } catch (\Exception $e) {
            DB::rollback();
            return response()->json([
                'success' => false,
                'message' => 'Failed to update sales rep: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Delete a sales rep
     */
    public function destroy($id)
    {
        DB::beginTransaction();
        try {
            $salesRep = SalesRep::findOrFail($id);
            $salesRep->delete();
            
            DB::commit();
            
            return response()->json([
                'success' => true,
                'message' => 'Sales rep deleted successfully'
            ]);
        } catch (\Exception $e) {
            DB::rollback();
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete sales rep: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Bulk deactivate sales reps
     */
    public function bulkDeactivate(Request $request)
    {
        $validated = $request->validate([
            'ids' => 'required|array',
            'ids.*' => 'exists:salesrep,id'
        ]);

        DB::beginTransaction();
        try {
            SalesRep::whereIn('id', $validated['ids'])
                ->update(['salesrep_status' => 0]);
            
            DB::commit();
            
            return response()->json([
                'success' => true,
                'message' => 'Sales reps deactivated successfully'
            ]);
        } catch (\Exception $e) {
            DB::rollback();
            return response()->json([
                'success' => false,
                'message' => 'Failed to deactivate sales reps: ' . $e->getMessage()
            ], 500);
        }
    }
}