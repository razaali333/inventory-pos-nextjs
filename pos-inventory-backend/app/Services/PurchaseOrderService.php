<?php

namespace App\Services;

use App\Models\Products;
use App\Models\UnitMapping;
use App\Models\Vendor;
use Illuminate\Support\Facades\DB;

class PurchaseOrderService
{
    /** Save or update purchase order details * @param array $data * @param array $trans * @return array */
    public function saveInvoice(array $data, array $trans): array
    {
        $poRemarks = $data['po_remarks'] ?? null;
        $warehouse = 0;

        DB::beginTransaction();

        try {
            if (isset($data['po_type']) && $data['po_type'] == 1) {
                ds('calling',$data);
                $newPoTotal = $data['po_total'] > 0 ? -1 * $data['po_total'] : $data['po_total'];
                if (isset($data['po_hidden_id']) && $data['po_hidden_id'] != 0) {

                    $poNo = $this->getInvoiceNumber($data['po_hidden_id'], 2);
                    DB::table('po_invoice')
                        ->where('invoice_id', $data['po_hidden_id'])
                        ->update([
                            'vendor_id' => $data['vendor_id'],
                            'invoice_type' => 2,
                            'invoice_date' => $data['po_date'],
                            'paid_date' => $data['po_due_date'],
                            'custom' => $poRemarks,
                            'invoice_total' => $newPoTotal,
                            'invoice_status' => $data['po_status_val']
                        ]);
                    $invoiceId = $data['po_hidden_id'];
                } else {
                    $poNo = $this->getInvoiceNumber(0, 2);
                    $invoiceId = DB::table('po_invoice')->insertGetId([
                        'vendor_id' => $data['vendor_id'],
                        'invoice_no' => $poNo,
                        'invoice_type' => 2,
                        'invoice_date' => $data['po_date'],
                        'paid_date' => $data['po_due_date'],
                        'custom' => $poRemarks,
                        'invoice_total' => $newPoTotal,
                        'invoice_status' => 2
                    ]);
                }
                DB::table('po_invoice_detail')->where('inv_id', $invoiceId)->delete();
                DB::table('po_receive')->where('po_id', $invoiceId)->delete();
                DB::table('item_warehouse')->where('inv_id', $invoiceId)->where('invoice_type', 5)->delete();
                DB::table('account_journal')->where('type', 'PO_RET')->where('inv_id', $invoiceId)->delete();

                foreach ($trans as $item) {
                    $itemQty = $item['item_quantity'] * $item['conv_from'];
                    $warehouse = $item['ware_id'] == 0 || $item['ware_id'] == "" ? 1 : $item['ware_id'];
                    $subTotal = $item['sub_total'];
                    $newSubTotal = $subTotal > 0 ? -1 * $subTotal : $subTotal;

                    DB::table('po_invoice_detail')->insert([
                        'inv_id' => $invoiceId,
                        'inv_item_id' => $item['item_id'],
                        'item_quantity' => $item['item_quantity'],
                        'conv_from' => $item['conv_from'],
                        'inv_item_quantity' => $itemQty,
                        'bonus_qty' => $item['bonus_quantity'] ?? 0,
                        'unit_id' => $item['unit_id'],
                        'unit_name' => $item['unit_name'],
                        'warehouse_id' => $warehouse,
                        'inv_item_price' => $item['unit_price'],
                        'inv_item_sprice' => $item['sale_price'],
                        'inv_item_discount' => $item['discount'] ?? 0,
                        'inv_item_subTotal' => $newSubTotal
                    ]);

                    $itemResult = Products::find($item['item_id']);
                    $assetId = $itemResult->asset_acc;
                    $cogsId = $itemResult->cogs_acc;
                    $vendor = Vendor::find($data['vendor_id']);
                    $accPayable = $vendor->vendor_acc_id;
                    $totalAsset = $newSubTotal;
                    $priceDiff = ($item['unit_price'] / $item['conv_from']) - $itemResult->normal_price;
                    $totalCogs = $priceDiff * $itemQty;
                    $newTotalAsset = $totalAsset - $totalCogs;
                    $convPrice = $item['conv_from'] * $itemResult->normal_price;

                    if ($item['unit_price'] != $convPrice) {
                        if ($item['unit_price'] < $convPrice) {
                            $journalId = DB::table('account_journal')->insertGetId([
                                'acc_id' => $assetId,
                                'journal_amount' => $newTotalAsset,
                                'journal_details' => 'Purchase Return',
                                'inv_id' => $invoiceId,
                                'item_id' => $item['item_id'],
                                'currency_rate' => 1,
                                'currency_id' => 1,
                                'type' => 'PO_RET',
                                'time' => now()->format('H:i:s'),
                                'entry_date' => $data['po_date']
                            ]);
                            DB::table('account_journal')->where('journal_id', $journalId)->update(['ref_id' => $journalId]);
                            DB::table('account_journal')->insert([
                                'acc_id' => $accPayable,
                                'journal_amount' => -1 * $totalAsset,
                                'journal_details' => 'Purchase Return Items',
                                'inv_id' => $invoiceId,
                                'ref_id' => $journalId,
                                'currency_rate' => 1,
                                'currency_id' => 1,
                                'type' => 'PO_RET',
                                'time' => now()->format('H:i:s'),   
                                'entry_date' => $data['po_date']
                            ]);
                            DB::table('account_journal')->insert([
                                'acc_id' => $cogsId,
                                'journal_amount' => $totalCogs,
                                'journal_details' => 'Purchase Return Item When Price Low',
                                'inv_id' => $invoiceId,
                                'currency_rate' => 1,
                                'type' => 'PO_RET_A',
                                'time' => now()->format('H:i:s'),
                                'currency_id' => 1,
                                'entry_date' => $data['po_date']
                            ]);
                        } else {
                            $journalId = DB::table('account_journal')->insertGetId([
                                'acc_id' => $assetId,
                                'journal_amount' => $totalAsset,
                                'journal_details' => 'Purchase Return',
                                'inv_id' => $invoiceId,
                                'item_id' => $item['item_id'],
                                'currency_rate' => 1,
                                'currency_id' => 1,
                                'type' => 'PO_RET',
                                'time' => now()->format('H:i:s'),
                                'entry_date' => $data['po_date']
                            ]);
                            DB::table('account_journal')->where('journal_id', $journalId)->update(['ref_id' => $journalId]);
                            DB::table('account_journal')->insert([
                                'acc_id' => $accPayable,
                                'journal_amount' => -1 * $totalAsset,
                                'journal_details' => 'Purchase Return Items',
                                'inv_id' => $invoiceId,
                                'ref_id' => $journalId,
                                'currency_rate' => 1,
                                'currency_id' => 1,
                                'type' => 'PO_RET',
                                'time' => now()->format('H:i:s'),
                                'entry_date' => $data['po_date']
                            ]);
                            DB::table('account_journal')->insert([
                                'acc_id' => $assetId,
                                'journal_amount' => -1 * $totalCogs,
                                'journal_details' => 'Purchase Return Item When Price High',
                                'inv_id' => $invoiceId,
                                'item_id' => $item['item_id'],
                                'currency_rate' => 1,
                                'type' => 'PO_RET_A',
                                'currency_id' => 1,
                                'time' => now()->format('H:i:s'),
                                'entry_date' => $data['po_date']
                            ]);
                            DB::table('account_journal')->insert([
                                'acc_id' => $cogsId,
                                'journal_amount' => $totalCogs,
                                'journal_details' => 'Purchase Return Item When Price High',
                                'inv_id' => $invoiceId,
                                'currency_rate' => 1,
                                'type' => 'PO_RET_A',
                                'time' => now()->format('H:i:s'),
                                'currency_id' => 1,
                                'entry_date' => $data['po_date']
                            ]);
                        }
                    } else {
                        $journalId = DB::table('account_journal')->insertGetId([
                            'acc_id' => $assetId,
                            'journal_amount' => $totalAsset,
                            'journal_details' => 'Purchase Return',
                            'inv_id' => $invoiceId,
                            'item_id' => $item['item_id'],
                            'currency_rate' => 1,
                            'currency_id' => 1,
                            'type' => 'PO_RET',
                            'time' => now()->format('H:i:s'),
                            'entry_date' => $data['po_date']
                        ]);
                        DB::table('account_journal')->where('journal_id', $journalId)->update(['ref_id' => $journalId]);
                        DB::table('account_journal')->insert([
                            'acc_id' => $accPayable,
                            'journal_amount' => -1 * $totalAsset,
                            'journal_details' => 'Purchase Return Items',
                            'inv_id' => $invoiceId,
                            'ref_id' => $journalId,
                            'currency_rate' => 1,
                            'currency_id' => 1,
                            'type' => 'PO_RET',
                            'time' => now()->format('H:i:s'),
                            'entry_date' => $data['po_date']
                        ]);
                    }

                    if ($item['bonus_quantity'] > 0) {
                        DB::table('item_warehouse')->insert([
                            'item_id' => $item['item_id'],
                            'inv_id' => $invoiceId,
                            'qty' => $item['bonus_quantity'],
                            'conv_from' => 1,
                            'warehouse_id' => $warehouse,
                            'unit_id' => 1,
                            'invoice_type' => 9,
                            'invoice_status' => 'Purchase Return B-Qty',
                            'inv_date' => date('Y-m-d')
                        ]);
                    }

                    $this->updateItemWarehouse($item, $invoiceId, $warehouse, $data['po_date'], 5, '{{ Purchase Return }}');

                    if ($data['po_hidden_id'] == 0) {
                        $unitPrice = $item['unit_price'] / $item['conv_from'];
                        $salePrice = $item['sale_price'] / $item['conv_from'];
                        $this->updateAvgCost($item['item_id'], $unitPrice, $salePrice, $item['item_quantity'], $item['conv_from'], $invoiceId, $data['po_date']);
                    }
                }
            } else {
                 ds($data);
                if (isset($data['po_hidden_id']) && $data['po_hidden_id'] != 0) {
                    $oldDate = DB::table('po_invoice')
                        ->where('invoice_id', $data['po_hidden_id'])
                        ->value('invoice_date');
                    $poNo = $this->getInvoiceNumber($data['po_hidden_id']);
                    DB::table('po_invoice')
                        ->where('invoice_id', $data['po_hidden_id'])
                        ->update([
                            'vendor_id' => $data['vendor_id'],
                            'invoice_date' => $oldDate,
                            'invoice_status' => $data['po_status_val'],
                            'paid_date' => $data['po_due_date'],
                            'custom' => $poRemarks,
                            'discount_invoice' => $data['po_discount'],
                            'invoice_total' => $data['po_total']
                        ]);
                    $invoiceId = $data['po_hidden_id'];
                } else {
                    $poNo = $this->getInvoiceNumber(0);
                    $invoiceId = DB::table('po_invoice')->insertGetId([
                        'invoice_no' => $poNo,
                        'invoice_type' => 1,
                        'vendor_id' => $data['vendor_id'],
                        'invoice_date' => $data['po_date'],
                        'invoice_status' => $data['po_status_val'],
                        'discount_invoice' => $data['po_discount'],
                        'invoice_total' => $data['po_total'],
                        'invoice_paid' => $data['po_paid'],
                        'paid_date' => $data['po_due_date'],
                        'custom' => $poRemarks
                    ]);
                }
                $oldDate = DB::table('po_invoice')
                    ->where('invoice_id', $invoiceId)
                    ->value('invoice_date');
                DB::table('po_invoice_detail')->where('inv_id', $invoiceId)->delete();
                DB::table('po_receive')->where('po_id', $invoiceId)->delete();
                DB::table('item_warehouse')->where('inv_id', $invoiceId)->where('invoice_type', 4)->delete();
                DB::table('account_journal')->where('inv_id', $invoiceId)->delete();

                foreach ($trans as $item) {
                    $itemQty = $item['item_quantity'] * $item['conv_from'];
                    $warehouse = $item['ware_id'] == 0 || $item['ware_id'] == "" ? 1 : $item['ware_id'];

                    DB::table('po_invoice_detail')->insert([
                        'inv_id' => $invoiceId,
                        'inv_item_id' => $item['item_id'],
                        'item_quantity' => $item['item_quantity'],
                        'conv_from' => $item['conv_from'],
                        'inv_item_quantity' => $itemQty,
                        'bonus_qty' => $item['bonus_quantity'] ?? 0,
                        'unit_id' => $item['unit_id'],
                        'unit_name' => $item['unit_name'],
                        'warehouse_id' => $warehouse,
                        'inv_item_price' => $item['unit_price'],
                        'inv_item_sprice' => $item['sale_price'],
                        'inv_item_discount' => $item['discount'] ?? 0,
                        'inv_item_subTotal' => $item['sub_total']
                    ]);

                    DB::table('po_receive')->insert([
                        'po_id' => $invoiceId,
                        'rec_item_id' => $item['item_id'],
                        'quantity' => $item['item_quantity'],
                        'rec_quantity' => $itemQty,
                        'rec_warehouse' => $item['ware_id'],
                        'rec_date' => $data['po_date'],
                        'rec_complete' => 1
                    ]);

                    $this->updateItemWarehouse($item, $invoiceId, $warehouse, $data['po_date'], 4, '{{ Purchase Order }}');

                    if ($item['bonus_quantity'] > 0) {
                        DB::table('item_warehouse')->insert([
                            'item_id' => $item['item_id'],
                            'inv_id' => $invoiceId,
                            'qty' => $item['bonus_quantity'],
                            'conv_from' => 1,
                            'warehouse_id' => $warehouse,
                            'unit_id' => 1,
                            'invoice_type' => 8,
                            'invoice_status' => 'Purchase Order B-Qty',
                            'inv_date' => $data['po_date']
                        ]);
                    }

                    Products::where('id', $item['item_id'])->update(['vendor' => $data['vendor_id']]);
                    if ($item['conv_from'] == 1) {
                        Products::where('id', $item['item_id'])->update(['sale_price' => $item['sale_price']]);
                    }
                    UnitMapping::where('item_id', $item['item_id'])
                        ->where('unit_id', $item['unit_id'])
                        ->update(['sale_price' => $item['sale_price']]);

                    $totalAsset = number_format($item['sub_total'], 2, '.', '');
                    $itemResult = Products::find($item['item_id']);
                    $assetId = $itemResult->asset_acc;
                    $vendor = Vendor::find($data['vendor_id']);
                    $accPayable = $vendor->vendor_acc_id;
                    $poRemarks = $poRemarks == "" ? "Items Received" : $poRemarks;

                    $journalId = DB::table('account_journal')->insertGetId([
                        'acc_id' => $assetId,
                        'journal_amount' => $totalAsset,
                        'journal_details' => $poRemarks,
                        'inv_id' => $invoiceId,
                        'item_id' => $item['item_id'],
                        'currency_rate' => 1,
                        'currency_id' => 1,
                        'type' => 'P',
                        'time' => now()->format('H:i:s'),
                        'entry_date' => $oldDate
                    ]);
                    DB::table('account_journal')->where('journal_id', $journalId)->update(['ref_id' => $journalId]);
                    DB::table('account_journal')->insert([
                        'acc_id' => $accPayable,
                        'journal_amount' => -1 * $totalAsset,
                        'journal_details' => $poRemarks,
                        'inv_id' => $invoiceId,
                        'ref_id' => $journalId,
                        'currency_rate' => 1,
                        'currency_id' => 1,
                        'type' => 'P',
                        'time' => now()->format('H:i:s'),
                        'entry_date' => $oldDate
                    ]);

                    if ($data['po_hidden_id'] == 0) {
                        $unitPrice = $item['unit_price'] / $item['conv_from'];
                        $salePrice = $item['sale_price'] / $item['conv_from'];
                        $this->updateAvgCost($item['item_id'], $unitPrice, $salePrice, $item['item_quantity'], $item['conv_from'], $invoiceId, $data['po_date']);
                    } else {
                        $unitPrice = $item['unit_price'] / $item['conv_from'];
                        $salePrice = $item['sale_price'] / $item['conv_from'];
                        $salePriceUpdate = $salePrice != 0 ? "sale_price='" . $salePrice . "'" : "";
                        DB::table('item')
                            ->where('id', $item['item_id'])
                            ->update([
                                'normal_price' => $unitPrice,
                                $salePriceUpdate
                            ]);
                    }
                }
            }

            DB::commit();
            return ["invoice_id" => $invoiceId, "po_no" => $poNo];
        } catch (\Exception $e) {
            DB::rollBack();
            throw $e;
        }
    }

    /** Get invoice number * @param int $id * @param int $type * @return int */
    private function getInvoiceNumber(int $id = 0, int $type = 1): int
    {
        if ($id == 0) {
            return DB::table('po_invoice')
                ->where('invoice_type', $type)
                ->max('invoice_no') + 1;
        } else {
            return DB::table('po_invoice')
                ->where('invoice_type', $type)
                ->where('invoice_id', $id)
                ->value('invoice_no');
        }
    }

    /** Update item warehouse * @param array $item * @param int $invoiceId * @param int $warehouse * @param string $date * @param int $invoiceType * @param string $status */
private function updateItemWarehouse(array $item, int $invoiceId, int $warehouse, string $date, int $invoiceType, string $status): void
{
    $qty = $item['item_quantity'];

    // For Purchase Return, store as negative qty
    if ($invoiceType == 5) {
        $qty = -1 * $qty;
    }

    DB::table('item_warehouse')->insert([
        'item_id'        => $item['item_id'],
        'inv_id'         => $invoiceId,
        'qty'            => $qty,
        'conv_from'      => $item['conv_from'],
        'warehouse_id'   => $warehouse,
        'unit_id'        => $item['unit_id'],
        'invoice_type'   => $invoiceType,
        'invoice_status' => $status,
        'inv_date'       => $date
    ]);
}

    /** Update average cost * @param int $item_id * @param float $unit_price * @param float $sale_price * @param float $quantity * @param float $conv_from * @param int $invoice_id * @param string $date */
    private function updateAvgCost($item_id, $unit_price, $sale_price, $quantity, $conv_from, $invoice_id, $date)
    {
        $new_qty = $quantity * $conv_from;
        $item = DB::table('item')->where('id', $item_id)->first();
        $old_qty = $item->quantity ?? 0;
        $old_cost = $item->avg_cost ?? 0;
        $normal_price = $item->normal_price;
        $total_new_qty = $old_qty + $new_qty;

        if ($old_qty > 0) {
            $old_total_value = $old_qty * $old_cost;
            $new_total_value = $new_qty * $unit_price;
            $combined_total_value = $old_total_value + $new_total_value;
            $new_avg_cost = $combined_total_value / $total_new_qty;
        } else {
            $new_avg_cost = $unit_price;
        }

        if ($total_new_qty < 0) {
            $new_avg_cost = $old_cost;
        } elseif ($new_avg_cost < 0) {
            $new_avg_cost = $normal_price;
        }

        $updateData = [
            'avg_cost' => $new_avg_cost,
            'normal_price' => $unit_price,
            'quantity' => $total_new_qty
        ];
        if (isset($sale_price) && $sale_price != 0) {
            $updateData['sale_price'] = $sale_price;
        }

        DB::table('item')
            ->where('id', $item_id)
            ->update($updateData);
    }
}