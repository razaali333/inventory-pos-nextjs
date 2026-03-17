<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PurchaseOrderService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Http\JsonResponse;

class PurchaseOrderController extends Controller
{
    /** Display a listing of the purchase orders. * @return JsonResponse */
    public function index(): JsonResponse
    {
        $purchaseOrders = DB::table('po_invoice')->where('invoice_type',1)->get();
        return response()->json([
            'success' => true,
            'data' => $purchaseOrders
        ]);
    }

    /** Get all purchase orders for dropdown/select. * @return JsonResponse */
    public function allPurchaseOrders(): JsonResponse
    {
        $purchaseOrders = DB::table('po_invoice')
            ->join('vendor', 'po_invoice.vendor_id', '=', 'vendor.vendor_id')
            ->select('po_invoice.invoice_id as id', 'po_invoice.invoice_no as order_no', 'po_invoice.vendor_id', 'vendor.vendor_name', 'po_invoice.invoice_date as date')
            ->where('po_invoice.invoice_type',1)
            ->orderBy('po_invoice.invoice_date', 'desc')
            ->get();
        return response()->json([
            'success' => true,
            'data' => $purchaseOrders
        ]);
    }

    /** Get purchase order count. * @return JsonResponse */
    public function count(): JsonResponse
    {
        $count = DB::table('po_invoice')->count();
        return response()->json([
            'success' => true,
            'data' => $count
        ]);
    }

    /** Display the specified purchase order. * @param int $id * @return JsonResponse */
    public function show(int $id): JsonResponse
    {
        $purchaseOrder = DB::table('po_invoice')->where('invoice_id', $id)->first();
        if (!$purchaseOrder) {
            return response()->json([
                'success' => false,
                'message' => 'Purchase order not found'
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



public function store(Request $request): JsonResponse
{
    // 1) Validate the nested payload
    $validator = Validator::make($request->all(), [
        // ----- header under "data" -----
        'data.po_hidden_id'               => 'nullable|integer',
        'data.vendor_id'                  => 'required|integer',
        'data.vendor_contact'             => 'nullable|string',
        'data.vendor_nobill'              => 'nullable|integer',
        'data.po_datetime_hidden'         => 'nullable|date',
        'data.po_date'                    => 'required|date_format:d/m/Y',
        'data.po_due_date'                => 'required|date_format:d/m/Y',
        'data.po_order_status'            => 'nullable|integer',
        'data.po_status_val'              => 'required|integer|in:1,2',
        'data.po_total'                   => 'required|numeric|min:0',
        'data.po_discount'                => 'nullable|numeric|min:0',
        'data.po_discount_purchase_order' => 'nullable|numeric|min:0',
        'data.po_paid'                    => 'nullable|numeric|min:0',
        'data.po_type'                    => 'nullable|integer',
        'data.po_payment_id'              => 'nullable|integer',
        'data.payment_links'              => 'nullable|string',
        'data.po_allow_email'             => 'nullable|boolean',
        'data.prev_total_balance'         => 'nullable|numeric',
        'data.order_no_ui'                => 'nullable|string',

        // ----- lines under "trans" -----
        'trans'                           => 'required|array|min:1',
        'trans.*.item_id'                 => 'required|integer',
        'trans.*.item_name'               => 'required|string',
        'trans.*.item_quantity'           => 'required|numeric|min:0',
        'trans.*.conv_from'               => 'required|numeric|min:1',
        'trans.*.unit_id'                 => 'required|integer',
        'trans.*.unit_name'               => 'required|string',
        'trans.*.ware_id'                 => 'nullable|integer',
        'trans.*.unit_price'              => 'required|numeric|min:0', // matches your payload
        'trans.*.net_price'               => 'required|numeric|min:0',
        'trans.*.sale_price'               => 'required|numeric|min:0',
        'trans.*.sub_total'               => 'required|numeric|min:0',
        'trans.*.bonus_quantity'          => 'nullable|numeric|min:0',
        'trans.*.normal_price'            => 'nullable|numeric|min:0',
    ]);

    if ($validator->fails()) {
        return response()->json([
            'success' => false,
            'message' => 'Validation errors',
            'errors'  => $validator->errors(),
        ], 422);
    }

    try {
        $validated = $validator->validated();

        // 2) Flatten header and alias keys your service/DB expect
        $header = $validated['data'] ?? [];

        // Optional key aliases (adjust if your service expects these)
        $header['payment_id']  = $header['po_payment_id']  ?? null;
        $header['po_status']   = $header['po_order_status'] ?? ($header['po_status'] ?? null);
        $header['order_no_id'] = $header['order_no_ui']    ?? ($header['order_no_id'] ?? null);
        unset($header['po_payment_id'], $header['po_order_status'], $header['order_no_ui']);

        // Convert dates (d/m/Y -> Y-m-d) if your DB/service expects ISO dates
        foreach (['po_date', 'po_due_date'] as $k) {
            if (!empty($header[$k])) {
                $header[$k] = \Carbon\Carbon::createFromFormat('d/m/Y', $header[$k])->format('Y-m-d');
            }
        }

        $lines = $validated['trans'];

        // 3) Save
        $purchaseOrderService = new PurchaseOrderService();
        $result = $purchaseOrderService->saveInvoice($header, $lines);

        return response()->json([
            'success'       => true,
            'msg'           => 'Purchase order saved successfully',
            'next_order_id' => $this->nextOrderId($result['invoice_id']),
            'pre_order_id'  => $this->previousOrderId($result['invoice_id']),
            'obj_id'        => $result['invoice_id'],
            'po_no'         => $result['po_no'],
        ]);
    } catch (\Throwable $e) {
        return response()->json([
            'success' => false,
            'message' => 'Failed to save purchase order: '.$e->getMessage(),
        ], 500);
    }
}


    /** Get next order ID * @param int $currentId * @return int|null */
    private function nextOrderId(int $currentId): ?int
    {
        return DB::table('po_invoice')
            ->where('invoice_id', '>', $currentId)
            ->min('invoice_id');
    }

    /** Get previous order ID * @param int $currentId * @return int|null */
    private function previousOrderId(int $currentId): ?int
    {
        return DB::table('po_invoice')
            ->where('invoice_id', '<', $currentId)
            ->max('invoice_id');
    }
}