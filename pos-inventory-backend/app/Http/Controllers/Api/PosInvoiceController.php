<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PosInvoice;
use App\Models\PosInvoiceDetail;
use App\Models\AccountJournal;
use App\Models\ItemWarehouse;
use App\Models\InvoicePayment;
use App\Models\Products;
use App\Models\Customer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Auth;
use App\Traits\CalculatesAverageCost;

class PosInvoiceController extends Controller
{
    use CalculatesAverageCost;

    /**
     * Save or update invoice
     */
    public function saveInvoice(Request $request)
    {
        $data = $request->all();
        $salesDetail = $request->sales_detail ? json_decode($request->sales_detail, false) : [];
        
        DB::beginTransaction();
        try {
            $result = [];
            
            if (!isset($data['returnMode']) || empty($data['returnMode'])) {
                $inv = $this->processInvoice($data, $salesDetail);
                $result['nextInvoice_no'] = $inv['last_id'] + 1;
                $result['curInvoice_no'] = $inv['last_id'];
                
                if ($inv['inv_no'] > 0) {
                    $result['invoice_no'] = $inv['inv_no'];
                }
            } else {
                $inv = $this->getSaleInvoiceNo();
                $result['invoice_no'] = $inv['inv_no'];
            }
            
            $lastCompleted = $this->getLastCompleted();
            if ($lastCompleted > 0) {
                $result['last_completed'] = $lastCompleted;
            }
            
            DB::commit();
            
            return response()->json([
                'success' => true,
                'data' => $result
            ]);
            
        } catch (\Exception $e) {
            DB::rollback();
            return response()->json([
                'success' => false,
                'message' => 'Failed to save invoice: ' . $e->getMessage()
            ], 500);
        }
    }
    
    /**
     * Process invoice based on action
     */
    private function processInvoice($data, $sale)
    {
        $lastId = 0;
        $invNo = 0;
        $userId = Auth::id() ?? 1; // Fallback to user 1 for development
        
        // Get last PO ID
        $lastPoId = DB::table('po_invoice')->max('invoice_id') ?? 0;
        
        switch ($data['action']) {
            case 'new':
                $lastId = $this->createNewInvoice($data, $userId, $lastPoId);
                break;
                
            case 'rename':
                $lastId = $this->renameInvoice($data);
                break;
                
            case 'sale':
                $result = $this->processSale($data, $sale, $lastPoId);
                $lastId = $data['invoice_id'];
                $invNo = $result['inv_no'];
                break;
                
            case 'hold':
                $lastId = $this->holdInvoice($data, $sale);
                break;
                
            case 'complete':
                if ($data['salereturn'] == 'false') {
                    $result = $this->completeInvoice($data, $sale, $userId, $lastPoId);
                    $lastId = $result['invoice_id'];
                    $invNo = $result['inv_no'];
                } else {
                    $lastId = $this->processSaleReturn($data, $sale, $userId, $lastPoId);
                }
                break;
                
            case 'del_invoice':
                $this->deleteInvoice($data['invoice_id']);
                break;
                
            case 'del_draft':
                $this->deleteDraftInvoice($data['invoice_id']);
                break;
        }
        
        return ['last_id' => $lastId, 'inv_no' => $invNo];
    }
    
    /**
     * Create new invoice
     */
    private function createNewInvoice($data, $userId, $lastPoId)
    {
        // Check if user already has any working draft invoice (invoice_type = 1, invoice_status = 1)
        // Only allow ONE working draft invoice per user at a time
        // Note: invoice_status = 0 is for held invoices (multiple allowed)
        // Note: invoice_status = 1 is for current working draft (only one allowed)
        $existingDraftInvoice = PosInvoice::where('user_id', $userId)
            ->where('invoice_type', 1)
            ->where('invoice_status', 1) // Working draft status
            ->orderBy('updated_date', 'desc')
            ->first();
        
        // If a working draft invoice exists, return it instead of creating a new one
        if ($existingDraftInvoice) {
            // Optionally update the existing draft invoice's date
            $existingDraftInvoice->update([
                'updated_date' => $data['invoice_date']
            ]);
            
            return $existingDraftInvoice->invoice_id;
        }
        
        // Create new invoice only if no working draft invoice exists for this user
        $invoice = PosInvoice::create([
            'cust_id' => $data['cust_id'],
            'invoice_name' => $data['invoice_name'],
            'user_id' => $userId,
            'invoice_date' => $data['invoice_date'],
            'updated_date' => $data['invoice_date'],
            'invoice_status' => $data['invoice_status'],
            'payment_method' => $data['paymethod'],
            'invoice_type' => 1,
            'last_po_id' => $lastPoId
        ]);
        
        return $invoice->invoice_id;
    }

    /**
     * Rename invoice
     */
    private function renameInvoice($data)
    {
        PosInvoice::where('invoice_id', $data['invoice_id'])->update([
            'invoice_name' => $data['invoice_name'],
            'updated_date' => $data['invoice_date']
        ]);
        
        return $data['invoice_id'];
    }
    
    /**
     * Process sale
     */
    private function processSale($data, $sale, $lastPoId)
    {
        $invNo = $this->getInvoiceNumber($data['invoice_id']);
        
        PosInvoice::where('invoice_id', $data['invoice_id'])->update([
            'invoice_total' => $data['invoice_total'],
            'invoice_paid' => $data['invoice_paid'],
            'invoice_no' => $invNo,
            'invoice_status' => $data['invoice_status'],
            'updated_date' => $data['invoice_date'],
            'cust_id' => $data['cust_id'],
            'last_po_id' => $lastPoId
        ]);
        
        // Delete existing details
        PosInvoiceDetail::where('inv_id', $data['invoice_id'])->delete();
        
        // Insert new details
        foreach ($sale as $item) {
            $itemCost = $this->getPurchasePrice($item->id);
            $itemQuantity = $item->quantity * $item->conv_from;
            $invItemSubTotal = $item->quantity * $item->price;
            
            PosInvoiceDetail::create([
                'inv_id' => $data['invoice_id'],
                'inv_item_id' => $item->id,
                'inv_item_name' => $item->name,
                'item_quantity' => $item->quantity,
                'conv_from' => $item->conv_from,
                'inv_item_quantity' => $itemQuantity,
                'unit_id' => $item->uom_unit,
                'warehouse_id' => 1,
                'unit_name' => $item->unit_name,
                'inv_item_price' => $item->a_price,
                'item_purchase_price' => $itemCost['avg_cost'] * $item->conv_from,
                'inv_item_discount' => $item->discount,
                'inv_item_subTotal' => $invItemSubTotal
            ]);
        }
        
        return ['inv_no' => $invNo];
    }
    
    /**
     * Hold invoice (set status to 0 for parking)
     */
    private function holdInvoice($data, $sale)
    {
        // Update invoice status to 0 (held/parked)
        PosInvoice::where('invoice_id', $data['invoice_id'])->update([
            'invoice_total' => $data['invoice_total'],
            'invoice_status' => 0, // Held status
            'updated_date' => $data['invoice_date'],
            'cust_id' => $data['cust_id'],
            'invoice_name' => $data['invoice_name'] ?? 'Held Invoice',
        ]);
        
        // Delete existing details
        PosInvoiceDetail::where('inv_id', $data['invoice_id'])->delete();
        
        // Insert new details
        foreach ($sale as $item) {
            $itemCost = $this->getPurchasePrice($item->id);
            $itemQuantity = $item->quantity * $item->conv_from;
            $invItemSubTotal = $item->quantity * $item->a_price;
            
            PosInvoiceDetail::create([
                'inv_id' => $data['invoice_id'],
                'inv_item_id' => $item->id,
                'inv_item_name' => $item->name,
                'item_quantity' => $item->quantity,
                'conv_from' => $item->conv_from,
                'inv_item_quantity' => $itemQuantity,
                'unit_id' => $item->uom_unit,
                'warehouse_id' => 1,
                'unit_name' => $item->unit_name,
                'inv_item_price' => $item->a_price,
                'item_purchase_price' => $itemCost['avg_cost'] * $item->conv_from,
                'inv_item_discount' => $item->discount,
                'inv_item_subTotal' => $invItemSubTotal
            ]);
        }
        
        return $data['invoice_id'];
    }
    
    /**
     * Complete invoice with journal entries
     */
    private function completeInvoice($data, $sale, $userId, $lastPoId)
    {
        // Get invoice number
        $invNo = $this->getInvoiceNumber($data['invoice_id']);
        
        // Update invoice
        PosInvoice::where('invoice_id', $data['invoice_id'])->update([
            'invoice_status' => $data['invoice_status'],
            'invoice_total' => $data['invoice_total'],
            'invoice_no' => $invNo,
            'salesrep_id' => $data['sale_rep'] ?? null,
            'cust_id' => $data['cust_id'],
            'invoice_paid' => $data['invoice_paid'],
            'discount' => $data['discount'] ?? 0,
            'discount_invoice' => $data['discount_invoice'] ?? 0,
            'invoice_date' => $data['invoice_date'],
            'updated_date' => $data['invoice_date'],
            'payment_method' => $data['paymethod'],
            'last_po_id' => $lastPoId
        ]);
        
        // Delete existing details and journal entries
        PosInvoiceDetail::where('inv_id', $data['invoice_id'])->delete();
        AccountJournal::where('inv_id', '-' . $data['invoice_id'])->delete();
        
        // Insert invoice details
        foreach ($sale as $item) {
            $itemCost = $this->getPurchasePrice($item->id);
            $itemQuantity = $item->quantity * $item->conv_from;
            $invItemSubTotal = $item->quantity * $item->a_price;
            
            PosInvoiceDetail::create([
                'inv_id' => $data['invoice_id'],
                'inv_item_id' => $item->id,
                'inv_item_name' => $item->name,
                'item_quantity' => $item->quantity,
                'conv_from' => $item->conv_from,
                'inv_item_quantity' => $itemQuantity,
                'unit_id' => $item->uom_unit,
                'warehouse_id' => 1,
                'unit_name' => $item->unit_name,
                'inv_item_price' => $item->a_price,
                'item_purchase_price' => $itemCost['avg_cost'] * $item->conv_from,
                'inv_item_discount' => $item->discount,
                'inv_item_subTotal' => $invItemSubTotal
            ]);
        }
        
        // Get customer account
        $customer = Customer::find($data['cust_id']);
        $accReceivable = $customer->cust_acc_id ?? -1;
        $payAccount = $accReceivable == -1 && isset($data['paymethod']) && $data['paymethod'] != -1
            ? $data['paymethod'] 
            : $accReceivable;
        
        // Process each sale item - create journal entries and update warehouse
        foreach ($sale as $item) {
            $this->createJournalEntries($item, $data, $payAccount, $userId);
            $this->updateItemWarehouse($item, $data['invoice_id']);
            
            // Update average cost after sale using the trait method
            $this->updateAvgCostAfterTransaction($item->id, 'sale', $item->quantity);
        }
        
        // Handle discounts if any
        $this->processDiscounts($data, $sale, $payAccount, $userId);
        
        // Handle payments - always create payment record when invoice is paid
        if (isset($data['paymethod']) && $data['paymethod'] != 0 && $data['invoice_paid'] != 0) {
            // For Walk In Customer or when no receivable account, use payment method account
            $paymentAccount = ($accReceivable == -1 || $accReceivable == 0) 
                ? $data['paymethod'] 
                : $accReceivable;
                
            $this->processPayment($data, $paymentAccount, $userId);
        }
        
        return [
            'invoice_id' => $data['invoice_id'],
            'inv_no' => $invNo
        ];
    }
    
    /**
     * Process sale return
     */
    private function processSaleReturn($data, $sale, $userId, $lastPoId)
    {
        // Create return invoice
        $returnInvoice = PosInvoice::create([
            'cust_id' => $data['cust_id'],
            'salesrep_id' => $data['sale_rep'] ?? null,
            'invoice_name' => 'Sale Return',
            'invoice_date' => $data['invoice_date'],
            'discount' => $data['discount'] ?? 0,
            'invoice_no' => $data['invoice_no'],
            'invoice_total' => ($data['invoice_total'] * -1),
            'invoice_paid' => $data['invoice_paid'],
            'updated_date' => $data['invoice_date'],
            'invoice_status' => $data['invoice_status'],
            'payment_method' => $data['paymethod'],
            'invoice_type' => 3,
            'sale_return' => 1,
            'last_po_id' => $lastPoId,
            'user_id' => $userId
        ]);
        
        $lastId = $returnInvoice->invoice_id;
        
        // Get sales return account
        $saleReturnAccount = DB::table('account_chart')
            ->where('acc_name', 'Sales Return')
            ->where('acc_description', '{{SALE_RETURN_ACCOUNT_SYSTEM}}')
            ->value('acc_id') ?? 5;
        
        // Get customer account
        $customer = Customer::find($data['cust_id']);
        $accReceivable = $customer->cust_acc_id ?? -1;
        
        // Process each return item
        foreach ($sale as $item) {
            $itemCost = $this->getPurchasePrice($item->id);
            $unitAvgCost = $itemCost['avg_cost'] * $item->conv_from;
            
            // Negative quantities for return
            $returnQuantity = $item->quantity * -1;
            $itemQuantityConverted = $returnQuantity * $item->conv_from;
            $invItemSubTotal = $returnQuantity * $item->price;
            
            // Create return invoice detail
            PosInvoiceDetail::create([
                'inv_id' => $lastId,
                'inv_item_id' => $item->id,
                'inv_item_name' => $item->name,
                'item_quantity' => $returnQuantity,
                'conv_from' => $item->conv_from,
                'inv_item_quantity' => $itemQuantityConverted,
                'unit_id' => $item->uom_unit,
                'warehouse_id' => 1,
                'unit_name' => $item->unit_name,
                'inv_item_price' => $item->a_price,
                'item_purchase_price' => $unitAvgCost,
                'inv_item_discount' => $item->discount,
                'inv_item_subTotal' => $invItemSubTotal
            ]);
            
            // Update warehouse (add back to inventory)
            ItemWarehouse::create([
                'item_id' => $item->id,
                'inv_id' => $lastId,
                'qty' => abs($itemQuantityConverted),
                'conv_from' => $item->conv_from,
                'warehouse_id' => 1,
                'unit_id' => $item->uom_unit,
                'invoice_type' => 1,
                'invoice_status' => '{{Sale Return}}',
                'inv_date' => now()->format('Y-m-d')
            ]);
            
            // Update average cost after return using the trait method
            $this->updateAvgCostAfterTransaction($item->id, 'return', $item->quantity);
            
            // Create journal entries for return
            $this->createReturnJournalEntries($item, $lastId, $saleReturnAccount, $accReceivable, $userId, $data);
        }
        
        // Process discounts on return if any
        $this->processReturnDiscounts($data, $sale, $accReceivable, $lastId, $userId);
        
        return $lastId;
    }

    /**
     * Create journal entries for sale
     */
    private function createJournalEntries($item, $data, $payAccount, $userId)
    {
        $itemCost = $this->getPurchasePrice($item->id);
        $unitAvgCost = $itemCost['avg_cost'] * $item->conv_from;
        $totalAsset = $item->quantity * $item->a_price;
        $totalCogs = $item->quantity * $unitAvgCost;
        
        // Debit customer/payment account
        $journal1 = AccountJournal::create([
            'acc_id' => $payAccount,
            'journal_amount' => $totalAsset,
            'journal_details' => 'Sale Items',
            'inv_id' => '-' . $data['invoice_id'],
            'item_id' => $item->id,
            'currency_rate' => 1,
            'type' => 'POS',
            'time' => now()->format('H:i:s'),
            'currency_id' => 1,
            'user_id' => $userId,
            'entry_date' => $data['invoice_date']
        ]);
        
        $journal1->update(['ref_id' => $journal1->journal_id]);
        
        // Credit sales account
        AccountJournal::create([
            'acc_id' => $itemCost['sale_acc'],
            'journal_amount' => -$totalAsset,
            'journal_details' => 'Sale Items',
            'inv_id' => '-' . $data['invoice_id'],
            'ref_id' => $journal1->journal_id,
            'currency_rate' => 1,
            'currency_id' => 1,
            'type' => 'POS',
            'time' => now()->format('H:i:s'),
            'user_id' => $userId,
            'entry_date' => $data['invoice_date']
        ]);
        
        // COGS entries
        $journal2 = AccountJournal::create([
            'acc_id' => $itemCost['cogs_acc'],
            'journal_amount' => $totalCogs,
            'journal_details' => 'Sale Items',
            'inv_id' => '-' . $data['invoice_id'],
            'currency_rate' => 1,
            'currency_id' => 1,
            'type' => 'POS',
            'time' => now()->format('H:i:s'),
            'user_id' => $userId,
            'entry_date' => $data['invoice_date']
        ]);
        
        $journal2->update(['ref_id' => $journal2->journal_id]);
        
        // Credit inventory account
        AccountJournal::create([
            'acc_id' => $itemCost['asset_acc'],
            'journal_amount' => -$totalCogs,
            'journal_details' => 'Sale Items',
            'inv_id' => '-' . $data['invoice_id'],
            'ref_id' => $journal2->journal_id,
            'currency_rate' => 1,
            'currency_id' => 1,
            'type' => 'POS',
            'time' => now()->format('H:i:s'),
            'user_id' => $userId,
            'entry_date' => $data['invoice_date']
        ]);
    }

    /**
     * Create journal entries for sale return
     */
    private function createReturnJournalEntries($item, $invoiceId, $saleReturnAccount, $accReceivable, $userId, $data)
    {
        $itemCost = $this->getPurchasePrice($item->id);
        $unitAvgCost = $itemCost['avg_cost'] * $item->conv_from;
        $totalAsset = $item->quantity * $item->a_price;
        $totalCogs = $item->quantity * $unitAvgCost;
        
        // Debit Sales Return account
        $journal1 = AccountJournal::create([
            'acc_id' => $saleReturnAccount,
            'journal_amount' => $totalAsset,
            'journal_details' => 'Sale Return Items',
            'inv_id' => '-' . $invoiceId,
            'item_id' => $item->id,
            'currency_rate' => 1,
            'type' => 'POS_RET',
            'time' => now()->format('H:i:s'),
            'currency_id' => 1,
            'user_id' => $userId,
            'entry_date' => $data['invoice_date']
        ]);
        
        $journal1->update(['ref_id' => $journal1->journal_id]);
        
        // Credit Accounts Receivable
        AccountJournal::create([
            'acc_id' => $accReceivable,
            'journal_amount' => -$totalAsset,
            'journal_details' => 'Sale Return Items',
            'inv_id' => '-' . $invoiceId,
            'ref_id' => $journal1->journal_id,
            'currency_rate' => 1,
            'currency_id' => 1,
            'type' => 'POS_RET',
            'time' => now()->format('H:i:s'),
            'user_id' => $userId,
            'entry_date' => $data['invoice_date']
        ]);
        
        // Reverse COGS
        $journal2 = AccountJournal::create([
            'acc_id' => $itemCost['cogs_acc'],
            'journal_amount' => -$totalCogs,
            'journal_details' => 'Sale Return Items',
            'inv_id' => '-' . $invoiceId,
            'currency_rate' => 1,
            'currency_id' => 1,
            'type' => 'POS_RET',
            'time' => now()->format('H:i:s'),
            'user_id' => $userId,
            'entry_date' => $data['invoice_date']
        ]);
        
        $journal2->update(['ref_id' => $journal2->journal_id]);
        
        // Debit Inventory account
        AccountJournal::create([
            'acc_id' => $itemCost['asset_acc'],
            'journal_amount' => $totalCogs,
            'journal_details' => 'Sale Return Items',
            'inv_id' => '-' . $invoiceId,
            'ref_id' => $journal2->journal_id,
            'currency_rate' => 1,
            'currency_id' => 1,
            'type' => 'POS_RET',
            'time' => now()->format('H:i:s'),
            'user_id' => $userId,
            'entry_date' => $data['invoice_date']
        ]);
    }

    /**
     * Process discounts
     */
    private function processDiscounts($data, $sale, $payAccount, $userId)
    {
        $discountAmount = ($data['discount_invoice'] ?? 0);
        
        // Add item-level discounts
        foreach ($sale as $item) {
            $discountAmount += (($item->a_price * ($item->discount / 100)) * $item->quantity);
        }
        
        if ($discountAmount > 0) {
            $discountAccount = DB::table('account_chart')
                ->where('acc_name', 'Discount')
                ->where('acc_description', '{{DISCOUNT_ACCOUNT_SYSTEM}}')
                ->value('acc_id') ?? 4;
            
            $journal = AccountJournal::create([
                'acc_id' => $discountAccount,
                'journal_amount' => $discountAmount,
                'journal_details' => 'Sale Discount',
                'inv_id' => '-' . $data['invoice_id'],
                'currency_rate' => 1,
                'type' => 'DIS',
                'time' => now()->format('H:i:s'),
                'currency_id' => 1,
                'user_id' => $userId,
                'entry_date' => $data['invoice_date']
            ]);
            
            $journal->update(['ref_id' => $journal->journal_id]);
            
            AccountJournal::create([
                'acc_id' => $payAccount,
                'journal_amount' => -$discountAmount,
                'journal_details' => 'Sale Discount',
                'inv_id' => '-' . $data['invoice_id'],
                'ref_id' => $journal->journal_id,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'DIS',
                'time' => now()->format('H:i:s'),
                'user_id' => $userId,
                'entry_date' => $data['invoice_date']
            ]);
        }
    }

    /**
     * Process return discounts
     */
    private function processReturnDiscounts($data, $sale, $accReceivable, $invoiceId, $userId)
    {
        $discountAmount = ($data['discount_invoice'] ?? 0);
        
        foreach ($sale as $item) {
            $discountAmount += (($item->a_price * ($item->discount / 100)) * $item->quantity);
        }
        
        if ($discountAmount > 0) {
            $incomeAccount = DB::table('account_chart')
                ->where('acc_name', 'Income on Sales Return')
                ->where('acc_description', '{{SALE_RETRUN_INCONE_ACCOUNT_SYSTEM}}')
                ->value('acc_id') ?? 6;
            
            $journal = AccountJournal::create([
                'acc_id' => $accReceivable,
                'journal_amount' => $discountAmount,
                'journal_details' => 'Sale Return Income',
                'inv_id' => '-' . $invoiceId,
                'currency_rate' => 1,
                'type' => 'SALE_RET_INCOME',
                'time' => now()->format('H:i:s'),
                'currency_id' => 1,
                'user_id' => $userId,
                'entry_date' => $data['invoice_date']
            ]);
            
            $journal->update(['ref_id' => $journal->journal_id]);
            
            AccountJournal::create([
                'acc_id' => $incomeAccount,
                'journal_amount' => -$discountAmount,
                'journal_details' => 'Sale Return Income',
                'inv_id' => '-' . $invoiceId,
                'ref_id' => $journal->journal_id,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'SALE_RET_INCOME',
                'time' => now()->format('H:i:s'),
                'user_id' => $userId,
                'entry_date' => $data['invoice_date']
            ]);
        }
    }

    /**
     * Process payment
     */
    private function processPayment($data, $paymentAccount, $userId)
    {
        if ($data['invoice_paid'] != 0) {
            // Create journal entry for payment method (Debit)
            $journal = AccountJournal::create([
                'acc_id' => $data['paymethod'],  // Fixed: was pay_method
                'journal_amount' => $data['invoice_paid'],
                'journal_details' => 'Payment',
                'inv_id' => '-' . $data['invoice_id'],
                'currency_rate' => 1,
                'type' => 'S',
                'time' => now()->format('H:i:s'),
                'currency_id' => 1,
                'user_id' => $userId,
                'entry_date' => $data['invoice_date']
            ]);
            
            $journal->update(['ref_id' => $journal->journal_id]);
            
            // Create journal entry for customer/cash account (Credit)
            AccountJournal::create([
                'acc_id' => $paymentAccount,  // Fixed: was $accReceivable, now uses parameter
                'journal_amount' => -$data['invoice_paid'],
                'journal_details' => 'Payment',
                'inv_id' => '-' . $data['invoice_id'],
                'ref_id' => $journal->journal_id,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'S',
                'time' => now()->format('H:i:s'),
                'user_id' => $userId,
                'entry_date' => $data['invoice_date']
            ]);
            
            // Create payment record in invoice_payment table
            InvoicePayment::create([
                'inv_id' => $data['invoice_id'],
                'pay_method' => $data['paymethod'],  // Fixed: was hardcoded 1, now uses actual value
                'pay_date' => $data['invoice_date'],
                'pay_amount' => $data['invoice_paid'],
                'pay_remarks' => 'Payment from POS',
                'invoice_type' => 2
            ]);
        }
    }
    
    /**
     * Update item warehouse
     */
    private function updateItemWarehouse($item, $invoiceId)
    {
        ItemWarehouse::create([
            'item_id' => $item->id,
            'inv_id' => $invoiceId,
            'qty' => -$item->quantity,
            'conv_from' => $item->conv_from,
            'warehouse_id' => 1,
            'unit_id' => $item->uom_unit,
            'invoice_type' => 2,
            'invoice_status' => '{{Sale Order}}',
            'inv_date' => now()->format('Y-m-d')
        ]);
    }
    
    /**
     * Get purchase price and accounts
     */
    private function getPurchasePrice($itemId)
    {
        $product = Products::find($itemId);
        
        return [
            'avg_cost' => $product->avg_cost ?? $product->opening_cost ?? 0,
            'sale_price' => $product->sale_price ?? 0,
            'asset_acc' => $product->asset_acc ?? 1,
            'sale_acc' => $product->sale_acc ?? 2,
            'cogs_acc' => $product->cogs_acc ?? 3
        ];
    }
    
    /**
     * Get next invoice number
     */
    private function getInvoiceNumber($invoiceId)
    {
        $count = PosInvoice::where('invoice_type', 1)
            ->where('invoice_status', '>', 0)
            ->count();
        
        return $count + 1;
    }
    
    /**
     * Get sale return invoice number
     */
    private function getSaleInvoiceNo()
    {
        $count = PosInvoice::where('invoice_type', 3)
            ->where('invoice_status', '>', 0)
            ->count();
        
        return ['inv_no' => $count + 1];
    }
    
    /**
     * Get last completed invoice amount
     */
    private function getLastCompleted()
    {
        $userId = Auth::id() ?? 1; // Fallback to user 1 for development
        
        $invoice = PosInvoice::select(DB::raw('(invoice_total - discount_invoice) as inv_amount'))
            ->where('invoice_type', 1)
            ->where('invoice_status', '>=', 2)
            ->where('user_id', $userId)
            ->orderBy('updated_date', 'desc')
            ->first();
        
        return $invoice ? $invoice->inv_amount : 0;
    }
    
    /**
     * Cleanup all draft invoices (bulk delete)
     */
    public function cleanupDrafts(Request $request)
    {
        try {
            $userId = Auth::id() ?? 1;
            
            // Get all draft invoices for this user
            $draftInvoices = PosInvoice::where('invoice_status', 1)
                ->where('user_id', $userId)
                ->pluck('invoice_id');
            
            $count = $draftInvoices->count();
            
            // Delete all draft invoices
            foreach ($draftInvoices as $invoiceId) {
                PosInvoice::where('invoice_id', $invoiceId)->delete();
                PosInvoiceDetail::where('inv_id', $invoiceId)->delete();
            }
            
            return response()->json([
                'success' => true,
                'message' => "Deleted {$count} draft invoice(s)",
                'count' => $count
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to cleanup drafts: ' . $e->getMessage()
            ], 500);
        }
    }
    
    /**
     * Delete draft invoice (only deletes from pos_invoice if status = 1)
     */
    private function deleteDraftInvoice($invoiceId)
    {
        // Only delete if invoice status is 1 (draft)
        $invoice = PosInvoice::where('invoice_id', $invoiceId)
            ->where('invoice_status', 1)
            ->first();
        
        if ($invoice) {
            // Only delete from pos_invoice table and details
            PosInvoice::where('invoice_id', $invoiceId)->delete();
            PosInvoiceDetail::where('inv_id', $invoiceId)->delete();
        }
    }
    
    /**
     * Delete invoice
     */
    private function deleteInvoice($invoiceId)
    {
        // Get items for average cost update
        $items = PosInvoiceDetail::where('inv_id', $invoiceId)
            ->select('inv_item_id', 'item_quantity')
            ->get();
        
        // Delete invoice and related records
        PosInvoice::where('invoice_id', $invoiceId)->delete();
        PosInvoiceDetail::where('inv_id', $invoiceId)->delete();
        AccountJournal::where('inv_id', '-' . $invoiceId)->delete();
        ItemWarehouse::where('inv_id', $invoiceId)->delete();
        
        // Recalculate average costs for affected items using the trait method
        foreach ($items as $item) {
            // For deleted invoices, do a full recalculation
            $this->updateAvgCost($item->inv_item_id);
        }
    }
}