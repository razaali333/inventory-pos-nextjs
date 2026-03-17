<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Http\JsonResponse;
class PurchaseReturnOrderController extends Controller
{
      public function index(): JsonResponse
    {
        $purchaseOrders = DB::table('po_invoice')->where('invoice_type',2)->get();
        return response()->json([
            'success' => true,
            'data' => $purchaseOrders
        ]);
    }
        public function allPurchaseReturnOrders(): JsonResponse
    {
        $purchaseOrders = DB::table('po_invoice')
            ->join('vendor', 'po_invoice.vendor_id', '=', 'vendor.vendor_id')
            ->select('po_invoice.invoice_id as id', 'po_invoice.invoice_no as order_no', 'po_invoice.vendor_id', 'vendor.vendor_name', 'po_invoice.invoice_date as date')
            ->where('po_invoice.invoice_type',2)
            ->orderBy('po_invoice.invoice_date', 'desc')
            ->get();
        return response()->json([
            'success' => true,
            'data' => $purchaseOrders
        ]);
    }

     public function count(): JsonResponse
    {
        $count = DB::table('po_invoice')->where('invoice_type',2)->count();
        return response()->json([
            'success' => true,
            'data' => $count
        ]);
    }
        public function show(int $id): JsonResponse
    {
        $purchaseOrder = DB::table('po_invoice')->where('invoice_id', $id)->first();
        if (!$purchaseOrder) {
            return response()->json([
                'success' => false,
                'message' => 'Purchase Return order not found'
            ], 404);
        }
        $details = DB::table('po_invoice_detail')
            ->where('inv_id', $id)
            ->get();
        return response()->json([
            'success' => true,
            'data' => [
                'purchase_order' => $purchaseOrder,
                'details' => $details
            ]
        ]);
    }


}
