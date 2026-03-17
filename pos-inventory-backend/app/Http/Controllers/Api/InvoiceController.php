<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\POSInvoice;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
class InvoiceController extends Controller
{
    public function getInvoices(Request $request)
    {
        // Extract DataTables parameters
        $draw = $request->input('draw', 1);
        $start = $request->input('start', 0);
        $length = $request->input('length', 20);
        $filterBy = $request->input('filterBy', '-1');
        $searchValue = $request->input('search.value', '');

        // Base query
        $query = PosInvoice::query()
            ->select([
                'pos_invoice.invoice_id as id',
                'pos_invoice.invoice_no',
                'pos_invoice.invoice_name as title',
                'pos_invoice.invoice_status',
                'pos_invoice.invoice_type',
                'pos_invoice.sale_return',
                'pos_invoice.invoice_total',
                'pos_invoice.discount_invoice',
                'pos_invoice.updated_date as invoice_date',
                'customer.cust_name as customer_name',
            ])
            ->leftJoin('customer', 'pos_invoice.cust_id', '=', 'customer.cust_id')
            ->where('pos_invoice.invoice_type', 1); // Only POS invoices

        // Apply filterBy for invoice status
        if ($filterBy === '0') {
            // Held invoices
            $query->where('pos_invoice.invoice_status', 0);
        } elseif ($filterBy === '1') {
            // Draft invoices
            $query->where('pos_invoice.invoice_status', 1);
        } elseif ($filterBy === '2') {
            // Completed invoices
            $query->where('pos_invoice.invoice_status', 2);
        }
        // If filterBy is '-1' (All), don't add status filter

        // Apply search
        if (!empty($searchValue)) {
            $query->where(function ($q) use ($searchValue) {
                $q->where('pos_invoice.invoice_name', 'LIKE', '%' . $searchValue . '%')
                  ->orWhere('customer.cust_name', 'LIKE', '%' . $searchValue . '%')
                  ->orWhere('pos_invoice.invoice_no', $searchValue)
                  ->orWhere('pos_invoice.invoice_total', 'LIKE', '%' . $searchValue . '%');
            });
        }

        // Get total records (all POS invoices)
        $recordsTotal = PosInvoice::where('invoice_type', 1)->count();

        // Get filtered count
        $recordsFiltered = $query->count();

        // Apply pagination
        $invoices = $query
            ->orderBy('pos_invoice.invoice_no', 'DESC')
            ->offset($start)
            ->limit($length)
            ->get();

        // Map invoices to DataTables format
        $data = $invoices->map(function ($invoice) {
            // Determine status text
            $statusText = 'Draft';
            if ($invoice->invoice_status == 0) {
                $statusText = 'Held';
            } elseif ($invoice->invoice_status == 2) {
                $statusText = 'Completed';
            }

            return [
                'id' => $invoice->id,
                'invoice_no' => $invoice->invoice_no,
                'title' => $invoice->title,
                'status' => $statusText,
                'invoice_status' => $invoice->invoice_status, // Include numeric status
                'invoice_date' => date('d/m/Y H:i', strtotime($invoice->invoice_date)),
                'invoice_customer' => $invoice->customer_name ?? 'Walk In Customer',
                'invoice_total' => (float) ($invoice->invoice_total - ($invoice->discount_invoice ?? 0)),
            ];
        })->toArray();

        // Return DataTables-compatible response
        return response()->json([
            'success' => true,
            'draw' => (int) $draw,
            'recordsTotal' => $recordsTotal,
            'recordsFiltered' => $recordsFiltered,
            'data' => $data,
        ]);
    }

    /**
     * Get single invoice details with items
     * Route: GET /api/pos/invoices/{id}
     */
    public function show($invoiceId)
{
    try {
        // Get invoice details from pos_invoice table
        $invoice = DB::table('pos_invoice')
            ->select([
                'pos_invoice.*',
                'customer.cust_name',
            ])
            ->leftJoin('customer', 'pos_invoice.cust_id', '=', 'customer.cust_id')
            ->where('pos_invoice.invoice_id', $invoiceId)
            ->first();

        if (!$invoice) {
            return response()->json([
                'success' => false,
                'message' => 'Invoice not found',
            ], 404);
        }

        // Get invoice items from pos_invoice_detail table with warehouse data
      $items = DB::table('pos_invoice_detail')
    ->select([
        'pos_invoice_detail.inv_item_id',
        'pos_invoice_detail.inv_item_name',
        'pos_invoice_detail.inv_item_price',
        'pos_invoice_detail.item_quantity',
        'pos_invoice_detail.conv_from',
        'pos_invoice_detail.inv_item_discount',
        'pos_invoice_detail.inv_item_subTotal',
        'pos_invoice_detail.unit_id',
        'pos_invoice_detail.unit_name',
        'pos_invoice_detail.item_purchase_price',
        'item.item_code as barcode', // This is correct
        DB::raw('COALESCE(SUM(item_warehouse.qty), 0) as qty_on_hand'),
    ])
    ->leftJoin('item', 'pos_invoice_detail.inv_item_id', '=', 'item.id')
    ->leftJoin('item_warehouse', function($join) {
        $join->on('pos_invoice_detail.inv_item_id', '=', 'item_warehouse.item_id')
             ->on('pos_invoice_detail.unit_id', '=', 'item_warehouse.unit_id');
    })
    ->where('pos_invoice_detail.inv_id', $invoiceId)
    ->groupBy(
        'pos_invoice_detail.pos_idx',
        'pos_invoice_detail.inv_item_id',
        'pos_invoice_detail.inv_item_name',
        'pos_invoice_detail.inv_item_price',
        'pos_invoice_detail.item_quantity',
        'pos_invoice_detail.conv_from',
        'pos_invoice_detail.inv_item_discount',
        'pos_invoice_detail.inv_item_subTotal',
        'pos_invoice_detail.unit_id',
        'pos_invoice_detail.unit_name',
        'pos_invoice_detail.item_purchase_price',
        'item.item_code'  // This is correct
    )
    ->get()
    ->map(function ($item) {
        return [
            'inv_item_id' => $item->inv_item_id,
            'inv_item_name' => $item->inv_item_name ?? 'Unknown Item',
            'inv_item_price' => (float) ($item->inv_item_price ?? 0),
            'item_quantity' => (float) ($item->item_quantity ?? 0),
            'conv_from' => (float) ($item->conv_from ?? 1),
            'inv_item_discount' => (float) ($item->inv_item_discount ?? 0),
            'inv_item_subTotal' => (float) ($item->inv_item_subTotal ?? 0),
            'unit_id' => $item->unit_id ?? '',
            'unit_name' => $item->unit_name ?? '',
            'item_purchase_price' => (float) ($item->item_purchase_price ?? 0),
            'qty_on_hand' => (float) ($item->qty_on_hand ?? 0),
            'barcode' => $item->barcode ?? 'N/A',
        ];
    });

        return response()->json([
            'success' => true,
            'data' => [
                'invoice_no' => $invoice->invoice_no ?? '',
                'invoice_name' => $invoice->invoice_name ?? 'Untitled',
                'invoice_date' => $invoice->invoice_date ?? date('Y-m-d'),
                'invoice_total' => (float) ($invoice->invoice_total ?? 0),
                'discount_invoice' => (float) ($invoice->discount_invoice ?? 0),
                'cust_id' => (string) ($invoice->cust_id ?? 0),
                'customer_name' => $invoice->cust_name ?? 'Walk In Customer',
                'payment_method' => (int) ($invoice->payment_method ?? 1),
                'salesrep_id' => $invoice->salesrep_id ?? 'default',
                'salereturn' => (bool) ($invoice->sale_return == 1),
                'invoice_status' => (int) ($invoice->invoice_status ?? 1),
                'items' => $items,
            ],
        ]);
    } catch (\Exception $e) {
        Log::error('Failed to load invoice: ' . $e->getMessage(), [
            'invoice_id' => $invoiceId,
            'trace' => $e->getTraceAsString()
        ]);

        return response()->json([
            'success' => false,
            'message' => 'Failed to load invoice: ' . $e->getMessage(),
        ], 500);
    }
}

    /**
     * Legacy method - kept for backward compatibility
     * Use show() method instead
     */
    public function getInvoiceDetails($invoiceId)
    {
        return $this->show($invoiceId);
    }
}