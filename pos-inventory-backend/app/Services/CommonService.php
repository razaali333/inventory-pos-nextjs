<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class CommonService
{
    // Mirrors model_common_common->getSingleItemQtyDetail($itemId, $wareId)
    public function getSingleItemQtyDetail(int $itemId, int $wareId = 0): array
{
    // Build the aggregate exactly like the CI query on item_warehouse
    $q = DB::table('item_warehouse')
        ->selectRaw("
            item_id,
            SUM(CASE WHEN invoice_type IS NOT NULL AND invoice_type != '' THEN qty * conv_from ELSE 0 END) AS QtyOnHand,
            SUM(CASE WHEN invoice_type = '6' THEN qty * conv_from ELSE 0 END) AS OpeningQty,
            SUM(CASE WHEN invoice_type = '2' THEN qty * conv_from ELSE 0 END) AS SaleQty,
            SUM(CASE WHEN invoice_type = '4' THEN qty * conv_from ELSE 0 END) AS PurchaseQty,
            SUM(CASE WHEN invoice_type = '7' THEN qty * conv_from ELSE 0 END) AS AdjustQty,
            SUM(CASE WHEN invoice_type = '1' THEN qty * conv_from ELSE 0 END) AS S_RetunQty,
            SUM(CASE WHEN invoice_type = '5' THEN qty * conv_from ELSE 0 END) AS P_ReturnQty
        ")
        ->where('item_id', $itemId);

    // Warehouse filter:
    // CI used: ware_id == 0 => AND warehouse_id != ''  (not empty string)
    if ($wareId === 0) {
        $q->where(function ($w) {
            $w->whereNotNull('warehouse_id')
              ->where('warehouse_id', '!=', '');
        });
    } else {
        $q->where('warehouse_id', $wareId);
    }

    $row = (array) $q->groupBy('item_id')->first();

    // Return CI-compatible defaults if no rows
    $defaults = [
        'QtyOnHand'    => '0',
        'OpeningQty'   => '0',
        'SaleQty'      => '0',
        'PurchaseQty'  => '0',
        'AdjustQty'    => '0',
        'S_RetunQty'   => '0', // keep CI's key spelling
        'P_ReturnQty'  => '0',
    ];

    if (empty($row)) {
        return $defaults;
    }

    // Ensure all keys exist and are strings (CI returns strings)
    $out = [];
    foreach ($defaults as $k => $v) {
        $out[$k] = (string) ($row[$k] ?? 0);
    }

    return $out;
}


    // Mirrors model_common_common->getUnits($itemId)
   public function getUnits(int $itemId): array
{
    // Optional: match CI's session hint
    // DB::statement('SET SQL_BIG_SELECTS=1');

    $rows = DB::table('unit_mapping as um')
        ->leftJoin('units as u', 'um.unit_id', '=', 'u.id')
        ->leftJoin('item as i', 'um.item_id', '=', 'i.id')
        ->leftJoin('item_warehouse as w', 'um.item_id', '=', 'w.item_id')
        ->where('um.item_id', $itemId)
        // Group by all non-aggregates (safer for strict SQL modes)
        ->groupBy(
            'um.unit_id',
            'um.item_id',
            'um.uom_id',
            'um.sale_price',
            'i.normal_price',
            'um.conv_from',
            'u.name',
            'u.id'
        )
        ->orderBy('um.uom_id')
        ->get([
            'um.item_id as item_id',
            'um.uom_id as uom_id',
            DB::raw('COALESCE(SUM(w.qty * w.conv_from / um.conv_from), 0) AS conv_qty'),
            'um.sale_price as sprice',
            DB::raw('(i.normal_price * um.conv_from) as nprice'),
            'um.conv_from as conv_from',
            'u.name as unit_name',
            'u.id as unit_id',
        ]);

    // Normalize types (optional; remove casts if you want raw DB values)
    return $rows->map(function ($r) {
        return [
            'item_id'    => (int) $r->item_id,
            'uom_id'     => (int) $r->uom_id,
            'conv_qty'   => (float) $r->conv_qty,
            'sprice'     => (float) $r->sprice,
            'nprice'     => (float) $r->nprice,
            'conv_from'  => (float) $r->conv_from,
            'unit_name'  => (string) $r->unit_name,
            'unit_id'    => (int) $r->unit_id,
        ];
    })->all();
}

    // Mirrors model_common_common->getPriceLevel($itemId)
    public function getPriceLevelForUnit(int $itemId): array
{
    // 1) Base sale price from unit_mapping for this unit
    $base = (float) (DB::table('unit_mapping')
        ->where('item_id', $itemId)
        ->value('sale_price') ?? 0);

    // If no base found, still return Base with 0 (matches CI’s behavior if missing)
    $out = [
        ['head' => 'Base Sale Price', 'sale_price' => round($base, 2)],
    ];

    // 2) Do we have per-item price levels?
    $perItemCount = DB::table('price_level_per_item')
        ->where('item_id', $itemId)
        ->count();

    // Global levels (when none per-item exist, exclude level_type = 2 like CI)
    $levelsQ = DB::table('price_level')
        ->select('level_id', 'level_name', 'level_dir', 'level_per', 'level_type');

    if ($perItemCount === 0) {
        $levelsQ->where('level_type', '!=', 2);
    }

    $levels = $levelsQ->orderBy('level_id')->get();

    // Map of per-item overrides: l_id => item_per_level
    $overrides = DB::table('price_level_per_item')
        ->where('item_id', $itemId)
        ->pluck('item_per_level', 'l_id'); // percent (can be +/−)

    foreach ($levels as $lvl) {
        // CI uses (level_dir * level_per) as percentage delta
        $pct = (float) $lvl->level_dir * (float) $lvl->level_per;

        // In CI, when per-item rows exist and a level’s computed percent is "0",
        // it tries to fetch an override from price_level_per_item for that level.
        if ($perItemCount > 0 && abs($pct) < 1e-9) {
            if (isset($overrides[$lvl->level_id])) {
                $pct = (float) $overrides[$lvl->level_id];
            }
        }

        $price = $base + ($pct / 100.0) * $base;

        $out[] = [
            'head'       => (string) $lvl->level_name,
            'sale_price' => round($price, 2),
        ];
    }

    return $out;
}

    // Mirrors model_dashboard_item->getitemwarehouse($itemId, $typeId)
  public function getItemWarehouses(int $itemId, int $typeId)
{
    // Preserve CI behavior: for type_id == 3, return 1
    if ($typeId === 3) {
        return 1;
    }

    $rows = DB::table('item_warehouse as iw')
        ->leftJoin('warehouses as w', 'w.warehouse_id', '=', 'iw.warehouse_id')
        ->where('iw.item_id', $itemId)
        ->groupBy('w.warehouse_id', 'w.warehouse_name')
        ->get([
            DB::raw('COALESCE(SUM(iw.qty * iw.conv_from), 0) as qty'),
            'w.warehouse_id as ware_id',
            'w.warehouse_name',
        ]);

    return $rows->map(function ($r) {
        return [
            'qty'             => (string) $r->qty,
            'ware_id'         => (int) $r->ware_id,
            'warehouse_name'  => (string) $r->warehouse_name,
        ];
    })->all();
}
    public function getPriceLevel(int $itemId): array
{
    return $this->getPriceLevelForUnit($itemId);
}
}
