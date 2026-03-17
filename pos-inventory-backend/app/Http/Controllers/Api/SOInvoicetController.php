<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\POSInvoice;
use Illuminate\Http\Request;
use App\Services\InvoiceService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;

class SOInvoicetController extends Controller
{
    public function __construct(private InvoiceService $service) {}

    public function count()
    {
        $count = POSInvoice::count();
        return response()->json(['count' => $count]);
    }

    public function store(Request $request)
    {
        // Accept both the legacy shape and direct JSON
        $saveNew = (int)($request->input('save_new', 1));

        // Decode trans (line items)
        $transRaw = $request->input('trans', []);
        if (is_string($transRaw)) {
            $transRaw = json_decode(html_entity_decode($transRaw), true) ?? [];
        }
        $det = is_array($transRaw) ? $transRaw : [];

        // If save_new=1, decode `data`, else use whole payload
        if ($saveNew === 1) {
            $dataRaw = $request->input('data', '{}');
            if (is_string($dataRaw)) {
                $data = json_decode(html_entity_decode($dataRaw), true) ?? [];
            } else {
                $data = (array)$dataRaw;
            }
        } else {
            $data = $request->all();
        }

        // Optional pick (for update flow)
        $pickRaw = $request->input('pick', []);
        if (is_string($pickRaw)) {
            $pick = json_decode(html_entity_decode($pickRaw), true) ?? [];
        } else {
            $pick = (array)$pickRaw;
        }

        // Default/guard fields expected by service
        $data['so_hidden_id'] = (string)($data['so_hidden_id'] ?? '0');
        $data['so_type']      = (string)($data['so_type'] ?? '0'); // 0/2=Sale Order, 1=Sale Return, 2=Estimate
        $data['so_datetime_hidden'] = $data['so_datetime_hidden'] ?? now()->format('Y-m-d H:i:s');
        $data['so_date']      = $data['so_date'] ?? now()->format('d/m/Y');
        $data['so_due_date']  = $data['so_due_date'] ?? now()->format('d/m/Y');
        $data['so_discount_invoice'] = (float)($data['so_discount_invoice'] ?? 0);
        $data['so_discount']  = (float)($data['so_discount'] ?? 0);
        $data['so_total']     = (float)($data['so_total'] ?? 0);
        $data['so_paid']      = (float)($data['so_paid'] ?? 0);
        $data['prev_total_balance'] = (float)($data['prev_total_balance'] ?? 0);

        try {
            $result = DB::transaction(function () use ($data, $det, $pick) {
                if ((string)$data['so_hidden_id'] === '0') {
                    return $this->service->saveInvoice($data, $det);
                }
                // Basic update (replace)
                return $this->service->updateInvoice($data, $det, $pick);
            });

            // next/prev helpers
            $next = $this->service->nextOrderId($result['invoice_id']);
            $prev = $this->service->previousOrderId($result['invoice_id']);

            return response()->json([
                'success' => true,
                'msg' => 'Saved successfully',
                'next_order_id' => $next,
                'pre_order_id'  => $prev,
                'obj_id' => $result['invoice_id'],
                'inv_no' => $result['inv_no'],
                'invoice_id' => $result['invoice_id'],
            ]);
        } catch (\Throwable $e) {
            Log::error('Invoice save failed', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'success' => false,
                'msg' => 'Save failed: ' . $e->getMessage(),
            ], 422);
        }
    }

      public function allInvoices(Request $request): JsonResponse
    {
        try {
            // Check if minimal mode (for sidebar/dropdown - fastest)
            $isMinimal = filter_var($request->input('minimal', false), FILTER_VALIDATE_BOOLEAN);
            
            if ($isMinimal) {
                return $this->getMinimalInvoices($request);
            }

            // Pagination parameters
            $page = (int) $request->input('page', 1);
            $limit = min((int) $request->input('limit', 50), 100); // Max 100 items
            $withDetails = filter_var($request->input('with_details', true), FILTER_VALIDATE_BOOLEAN);
            
            // Build query
            $query = DB::table('pos_invoice')
                ->join('customer', 'pos_invoice.cust_id', '=', 'customer.cust_id')
                ->select(
                    'pos_invoice.invoice_id',
                    'pos_invoice.cust_id',
                    'pos_invoice.invoice_no',
                    'pos_invoice.invoice_date',
                    DB::raw("DATE_ADD(pos_invoice.invoice_date, INTERVAL 7 DAY) as so_due_date"),
                    'pos_invoice.invoice_total',
                    'pos_invoice.invoice_paid',
                    'pos_invoice.discount_invoice',
                    'pos_invoice.invoice_status',
                    'pos_invoice.salesrep_id',
                    'pos_invoice.created_at',
                    'pos_invoice.updated_at',
                    'customer.cust_name as customer_name'
                )->where('pos_invoice.invoice_type', 2);

            // Apply filters
            if ($request->has('customer_id')) {
                $query->where('pos_invoice.cust_id', $request->customer_id);
            }

            if ($request->has('status')) {
                $query->where('pos_invoice.so_order_status', $request->status);
            }

            if ($request->has('from_date')) {
                $query->where('pos_invoice.invoice_date', '>=', $request->from_date);
            }

            if ($request->has('to_date')) {
                $query->where('pos_invoice.invoice_date', '<=', $request->to_date);
            }

            // Count total before pagination
            $total = $query->count();

            // Apply pagination
            $offset = ($page - 1) * $limit;
            $invoices = $query
                ->orderByDesc('pos_invoice.invoice_id')
                ->offset($offset)
                ->limit($limit)
                ->get();

            // Load details if requested (OPTIMIZED: single query instead of N+1)
            if ($withDetails && $invoices->isNotEmpty()) {
                $invoiceIds = $invoices->pluck('invoice_id')->toArray();
                
                // Single query to get all details
                $details = DB::table('pos_invoice_detail')
                    ->whereIn('inv_id', $invoiceIds)
                    ->get()
                    ->groupBy('inv_id');

                // Attach details to each invoice
                foreach ($invoices as $invoice) {
                    $invoice->details = $details->get($invoice->invoice_id, collect());
                }
            }

            return response()->json([
                'success' => true,
                'data' => $invoices,
                'pagination' => [
                    'current_page' => $page,
                    'per_page' => $limit,
                    'total' => $total,
                    'last_page' => ceil($total / $limit),
                    'from' => $offset + 1,
                    'to' => min($offset + $limit, $total),
                ],
                'message' => 'Invoices retrieved successfully'
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error retrieving invoices: ' . $e->getMessage(),
                'data' => []
            ], 500);
        }
    }
    /**
     * OPTIMIZED: Get minimal invoice data for dropdowns/sidebar
     * Returns only: id, order_no, customer_name, date, total
     * This is 90% lighter than full data
     */
    private function getMinimalInvoices(Request $request): JsonResponse
    {
        try {
            $limit = min((int) $request->input('limit', 100), 200);
            $page = (int) $request->input('page', 1);
            $offset = ($page - 1) * $limit;

            $query = DB::table('pos_invoice')
                ->join('customer', 'pos_invoice.cust_id', '=', 'customer.cust_id')
                ->select(
                    'pos_invoice.invoice_id as id',
                    'pos_invoice.invoice_no',
                    'customer.cust_name as customer',
                    DB::raw('DATE(pos_invoice.invoice_date) as date'),
                    'pos_invoice.so_total as total',
                    'pos_invoice.so_order_status as status'
                );

            // Apply filters
            if ($request->has('customer_id')) {
                $query->where('pos_invoice.cust_id', $request->customer_id);
            }

            if ($request->has('status')) {
                $query->where('pos_invoice.so_order_status', $request->status);
            }

            // Get total count
            $total = $query->count();

            // Get paginated results
            $invoices = $query
                ->orderByDesc('pos_invoice.invoice_id')
                ->offset($offset)
                ->limit($limit)
                ->get();

            return response()->json([
                'success' => true,
                'data' => $invoices,
                'has_more' => ($offset + $limit) < $total,
                'total' => $total,
                'message' => 'Minimal invoices retrieved successfully'
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error retrieving minimal invoices: ' . $e->getMessage(),
                'data' => []
            ], 500);
        }
    }

    /**
     * Get single invoice with full details
     */
    public function getInvoiceDetail($id): JsonResponse
    {
        try {
            $invoice = DB::table('pos_invoice')
                ->join('customer', 'pos_invoice.cust_id', '=', 'customer.cust_id')
                ->where('pos_invoice.invoice_id', $id)
                ->select('pos_invoice.*', 'customer.cust_name as customer_name')
                ->first();

            if (!$invoice) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invoice not found',
                ], 404);
            }

            // Load invoice details
            $invoice->details = DB::table('pos_invoice_detail')
                ->where('inv_id', $invoice->invoice_id)
                ->get();

            return response()->json([
                'success' => true,
                'data' => $invoice,
                'message' => 'Invoice detail retrieved successfully'
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error retrieving invoice: ' . $e->getMessage(),
            ], 500);
        }
    }
    // -------------------------------
    // Detail endpoints
    // -------------------------------

    // /invoices/123 or /invoices/show/123
    public function show(int $id)
    {
        $payload = $this->buildInvoiceDetailPayload($id);
        if (!$payload) {
            return response()->json(['message' => 'Invoice not found'], 404);
        }
        return response()->json(['data' => $payload]);
    }

    // /invoices/detail?id=123 or /invoices/getById?id=123
    public function detail(Request $request)
    {
        $id = (int)$request->query('id', 0);
        if ($id <= 0) {
            return response()->json(['message' => 'Missing id'], 422);
        }
        $payload = $this->buildInvoiceDetailPayload($id);
        if (!$payload) {
            return response()->json(['message' => 'Invoice not found'], 404);
        }
        return response()->json(['data' => $payload]);
    }

    // -------------------------------
    // Helper: build normalized payload
    // -------------------------------
      private function buildInvoiceDetailPayload(int $invoiceId): ?array
    {
        $inv = DB::table('pos_invoice as i')
            ->leftJoin('customer as c', 'i.cust_id', '=', 'c.cust_id')
            ->select('i.*', 'c.cust_name as customer_name')
            ->where('i.invoice_id', $invoiceId)
            ->first();

        if (!$inv) return null;

        // Dates: allow both DB date/time and existing d/m/Y
        $soDate = $this->firstNonEmpty([
            $inv->so_date ?? null,
            $inv->date ?? null,
            $inv->created_at ?? null,
        ]);

        // Since so_due_date column does not exist, add 7 days to invoice date ($soDate)
        $soDue = null;
        if ($soDate) {
            $soDue = date('Y-m-d', strtotime($soDate . ' +7 days'));
        } else {
            // Fallback to due_date if available and no soDate
            $soDue = $this->firstNonEmpty([
                $inv->due_date ?? null,
            ]);
        }

        $soDateDMY = $this->toDMY($soDate);
        $soDueDMY  = $this->toDMY($soDue ?: $soDate);

        // Order #
        $invNo   = $inv->inv_no   ?? $inv->invoice_no ?? $inv->invoice_no ?? null;
        $orderUi = $inv->order_no_ui ?? ($invNo ? ('INV-' . str_pad((string)$invNo, 5, '0', STR_PAD_LEFT)) : ('INV-' . $inv->invoice_id));

        // Scalars
        $soTotal = $this->firstNumber([$inv->so_total ?? null, $inv->total ?? null, $inv->grand_total ?? null, $inv->net_total ?? null], 0.0);
        $soPaid  = $this->firstNumber([$inv->so_paid ?? null, $inv->paid ?? null, $inv->amount_paid ?? null], 0.0);
        $soDiscI = $this->firstNumber([$inv->so_discount_invoice ?? null, $inv->discount_invoice ?? null, $inv->invoice_discount ?? null], 0.0);
        $salesRep= $inv->so_salesrep ?? $inv->salesrep_id ?? $inv->sales_rep_id ?? 1;

        // -------- LINE ITEMS from pos_invoice_detail (your schema) --------
        // Columns present (per your screenshot):
        // inv_id, inv_item_id, inv_item_name, item_quantity, inv_item_quantity,
        // conv_from, bonus_qty, unit_id, batch_no, warehouse_id, unit_name,
        // item_purchase_price, inv_item_price, inv_item_discount, inv_item_subTotal
        $lines = DB::table('pos_invoice_detail as d')
            ->where('d.inv_id', $invoiceId)
            ->select([
                'd.inv_item_id as item_id',
                'd.inv_item_name as item_name',
                DB::raw('COALESCE(d.item_quantity, d.inv_item_quantity, 0) as item_quantity'),
                DB::raw('COALESCE(d.conv_from, 1) as conv_from'),
                DB::raw('COALESCE(d.unit_id, 0) as unit_id'),
                DB::raw('COALESCE(d.unit_name, "") as unit_name'),
                DB::raw('COALESCE(d.inv_item_price, 0) as unit_price'),
                DB::raw('COALESCE(d.inv_item_discount, 0) as discount'),
                DB::raw('COALESCE(d.inv_item_subTotal, 0) as sub_total'),
                DB::raw('COALESCE(d.bonus_qty, 0) as bonus_quantity'),
                DB::raw('COALESCE(d.warehouse_id, 1) as ware_id'),
                DB::raw('COALESCE(d.item_purchase_price, 0) as purchase_price'),
                DB::raw('COALESCE(d.batch_no, "") as batch_no'),
            ])
            ->get();

        $trans = [];
        foreach ($lines as $ln) {
            $qty       = (float)($ln->item_quantity ?? 0);
            $uPrice    = (float)($ln->unit_price ?? 0);
            $discPct   = (float)($ln->discount ?? 0);
            $netPrice  = $uPrice - ($uPrice * $discPct / 100.0);
            $subTotal  = (float)($ln->sub_total ?? 0);
            if ($subTotal <= 0) {
                $subTotal = $netPrice * $qty;
            }

            $trans[] = [
                'item_id'        => (int)$ln->item_id,
                'item_name'      => (string)$ln->item_name,
                'item_quantity'  => $qty,
                'conv_from'      => (float)$ln->conv_from,
                'unit_id'        => (int)$ln->unit_id,
                'unit_name'      => (string)$ln->unit_name,
                'unit_price'     => $uPrice,
                'discount'       => $discPct,
                'net_price'      => $netPrice,
                'sub_total'      => $subTotal,
                'bonus_quantity' => (float)$ln->bonus_quantity,
                'ware_id'        => (int)$ln->ware_id,
                'type'           => 1, // stock-affecting (not present in table; fixed)
                // Optional passthroughs if you want them:
                'batch_no'       => (string)$ln->batch_no,
                'purchase_price' => (float)$ln->purchase_price,
            ];
        }

        return [
            'invoice_id'           => (int)$inv->invoice_id,
            'order_no_ui'          => (string)$orderUi,
            'order_no'             => (string)($inv->invoice_no ?? $invNo ?? $orderUi),
            'so_date'              => $soDateDMY,
            'so_due_date'          => $soDueDMY,
            'customer_id'          => (int)($inv->cust_id ?? 0),
            'customer_name'        => (string)($inv->customer_name ?? ''),
            'so_salesrep'          => (int)$salesRep,
            'so_discount_invoice'  => (float)$soDiscI,
            'so_paid'              => (float)$soPaid,
            'so_total'             => (float)$soTotal,
            'trans'                => $trans,
        ];
    }

    private function firstNonEmpty(array $vals): ?string
    {
        foreach ($vals as $v) {
            if ($v !== null && $v !== '') return (string)$v;
        }
        return null;
    }

    private function firstNumber(array $vals, float $default = 0.0): float
    {
        foreach ($vals as $v) {
            if ($v === null || $v === '') continue;
            $n = (float)$v;
            if (is_finite($n)) return $n;
        }
        return $default;
    }

    private function toDMY(?string $val): ?string
    {
        if (!$val) return null;
        // If already d/m/Y, keep it
        if (preg_match('#^\d{1,2}/\d{1,2}/\d{4}$#', $val)) {
            return $val;
        }
        try {
            return Carbon::parse($val)->format('d/m/Y');
        } catch (\Throwable $e) {
            return $val; // fallback raw
        }
    }
}
