<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Products;
use App\Models\UnitMapping;
use App\Models\UomBarcode;
use App\Models\CustomFieldsValue;
use App\Models\ItemWarehouse;
use App\Models\AccountJournal;
use App\Models\ProductCategory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Carbon\Carbon;
use App\Services\CommonService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
class ProductController extends Controller
{

 public function index(Request $request): JsonResponse
    {
        // Check if minimal data is requested (for sidebar/dropdown)
        $isMinimal = filter_var($request->input('minimal', false), FILTER_VALIDATE_BOOLEAN);
        
        if ($isMinimal) {
            return $this->getMinimalProducts($request);
        }

        // Check if pagination is requested
        $shouldPaginate = filter_var($request->input('paginate', false), FILTER_VALIDATE_BOOLEAN);
        $perPage = (int) $request->input('per_page', 50);
        $search = $request->input('search', '');
        $categoryId = $request->input('category_id');
        $typeId = $request->input('type_id');
        $status = $request->input('status');

        // Build query with relationships
        $query = Products::with([
            'category',
            'type',
            'mainUnit',
            'saleUnitRelation',
            'purchaseUnitRelation',
            'unitMappings.uomUnit',
            'unitMappings.baseUnit',
        ])
        ->select(
            'id',
            'item_name',
            'category_id',
            'normal_price',
            'sale_price',
            'item_code',
            'type_id',
            'item_status',
            'unit',
            'sale_unit',
            'purchase_unit',
            'quantity',
            'opening_cost',
            'avg_cost',
            'reorder_point',
            'part_number',
            'picture',
            'cogs_acc',
            'sale_acc',
            'asset_acc',
        );

        // Apply search filter
        if ($search) {
            $query->where(function($q) use ($search) {
                $q->where('item_name', 'like', "%{$search}%")
                  ->orWhere('item_code', 'like', "%{$search}%")
                  ->orWhere('part_number', 'like', "%{$search}%");
            });
        }

        // Apply category filter
        if ($categoryId) {
            $query->where('category_id', $categoryId);
        }

        // Apply type filter
        if ($typeId) {
            $query->where('type_id', $typeId);
        }

        // Apply status filter
        if ($status && $status !== 'all') {
            $query->where('item_status', $status);
        }

        // Order by most recent first
        $query->orderBy('id', 'desc');

        // Get data with or without pagination
        if ($shouldPaginate) {
            $items = $query->paginate($perPage);
            $data = $items->getCollection();
        } else {
            // Limit to 100 items if no pagination to prevent overload
            $limit = (int) $request->input('limit', 100);
            $data = $query->limit($limit)->get();
            $items = null;
        }

        // Transform the data
        $transformedData = $data->map(function ($item) {
            return $this->transformProduct($item);
        });

        // Return paginated or simple response
        if ($shouldPaginate && $items) {
            return response()->json([
                'data' => $transformedData,
                'current_page' => $items->currentPage(),
                'last_page' => $items->lastPage(),
                'per_page' => $items->perPage(),
                'total' => $items->total(),
                'from' => $items->firstItem(),
                'to' => $items->lastItem(),
            ]);
        }

        return response()->json($transformedData);
    }

    /**
     * Get minimal product data for dropdowns/sidebars
     * Much faster as it doesn't load relationships
     */
      /**
     * DEBUGGABLE VERSION - Get minimal product data with SQL debugging
     */
    private function getMinimalProducts(Request $request): JsonResponse
    {
        // Enable query logging
        DB::enableQueryLog();
        
        // Log all incoming parameters
        // \Log::info('getMinimalProducts called with params:', $request->all());
        
        $search = $request->input('search', '');
        $categoryId = $request->input('category_id');
        $typeId = $request->input('type_id');
        $status = $request->input('status', '1'); // Default is 'activated'
        $limit = (int) $request->input('limit', 100);

        // Build query
        $query = Products::select(
            'id',
            'item_name',
            'item_code',
            'category_id',
            'type_id',
            'item_status'
        );
        
        // Apply filters
        if ($search) {
            $query->where(function($q) use ($search) {
                $q->where('item_name', 'like', "%{$search}%")
                  ->orWhere('item_code', 'like', "%{$search}%");
            });
        }

        if ($categoryId) {
            $query->where('category_id', $categoryId);
        }

        if ($typeId) {
            $query->where('type_id', $typeId);
        }

        if ($status && $status !== 'all') {
            $query->where('item_status', $status);
        }

        // Get the SQL before executing
        $sql = $query->toSql();
        $bindings = $query->getBindings();
        
        // Log SQL query
        // \Log::info('SQL Query:', ['sql' => $sql, 'bindings' => $bindings]);
        
        // Echo SQL for debugging (will appear in response)
        $fullSql = $this->getFullSql($sql, $bindings);
        // Execute query
        $items = $query->limit($limit)
                       ->orderBy('item_name')
                       ->get();
        
        // Check if items are retrieved
        // \Log::info('Items count:', ['count' => $items->count()]);
        
        // If no items, try a basic query to see if table has data
        if ($items->isEmpty()) {
            $totalCount = Products::count();
            
            // Try getting first 5 items without any filters
            $sampleItems = Products::select('id', 'item_name', 'item_status')
                                   ->limit(5)
                                   ->get();
        }
        
        // Transform items
        $transformedItems = $items->map(function ($item) {
            return [
                'id' => $item->id,
                'item_name' => $item->item_name,
                'item_code' => $item->item_code,
                'category_id' => $item->category_id,
                'type_id' => $item->type_id,
                'item_status' => $item->item_status,
            ];
        });

        // Log final result
        // Log::info('Returning items:', ['count' => $transformedItems->count()]);
        
        // Get all executed queries
        $queries = DB::getQueryLog();
        ds($queries);

        return response()->json($transformedItems);
    }

    /**
     * Helper to get full SQL with bindings replaced
     */
    private function getFullSql($sql, $bindings)
    {
        foreach ($bindings as $binding) {
            $value = is_numeric($binding) ? $binding : "'" . $binding . "'";
            $sql = preg_replace('/\?/', $value, $sql, 1);
        }
        return $sql;
    }

    /**
     * TEST VERSION - Returns data without filters to check if table has data
     */
    public function testMinimal(): JsonResponse
    {
        // Simple query without any filters
        $items = Products::select(
            'id',
            'item_name',
            'item_code',
            'category_id',
            'type_id',
            'item_status'
        )
        ->limit(10)
        ->get();

        return response()->json([
            'total_count' => Products::count(),
            'items_returned' => $items->count(),
            'items' => $items,
            'table_name' => (new Products())->getTable(),
        ]);
    }

    /**
     * ALTERNATIVE VERSION - Without default status filter
     * The issue might be that your items don't have status='activated'
     */
    private function getMinimalProductsNoDefaultStatus(Request $request): JsonResponse
    {
        DB::enableQueryLog();
        
        $search = $request->input('search', '');
        $categoryId = $request->input('category_id');
        $typeId = $request->input('type_id');
        $status = $request->input('status'); // No default!
        $limit = (int) $request->input('limit', 100);

        $query = Products::select(
            'id',
            'item_name',
            'item_code',
            'category_id',
            'type_id',
            'item_status'
        );
        
        // Apply filters
        if ($search) {
            $query->where(function($q) use ($search) {
                $q->where('item_name', 'like', "%{$search}%")
                  ->orWhere('item_code', 'like', "%{$search}%");
            });
        }

        if ($categoryId) {
            $query->where('category_id', $categoryId);
        }

        if ($typeId) {
            $query->where('type_id', $typeId);
        }

        // Only apply status filter if explicitly provided
        if ($status && $status !== 'all') {
            $query->where('item_status', $status);
        }

        $sql = $query->toSql();
        $bindings = $query->getBindings();
        $fullSql = $this->getFullSql($sql, $bindings);
        
        echo "<!-- SQL: $fullSql -->\n";

        $items = $query->limit($limit)
                       ->orderBy('item_name')
                       ->get()
                       ->map(function ($item) {
                           return [
                               'id' => $item->id,
                               'item_name' => $item->item_name,
                               'item_code' => $item->item_code,
                               'category_id' => $item->category_id,
                               'type_id' => $item->type_id,
                               'item_status' => $item->item_status,
                           ];
                       });

        return response()->json($items);
    }

    /**
     * Transform a single product with all relationships
     */
    private function transformProduct($item): array
    {
        $unitMappings = $item->unitMappings->map(function ($mapping) {
            return [
                'id' => $mapping->id,
                'uom_id' => $mapping->uom_id,
                'uom_name' => $mapping->uomUnit ? $mapping->uomUnit->name : null,
                'unit_id' => $mapping->unit_id,
                'base_unit_name' => $mapping->baseUnit ? $mapping->baseUnit->name : null,
                'conv_from' => $mapping->conv_from,
                'conv_to' => $mapping->conv_to,
                'qty_on_hand' => $mapping->qty_on_hand,
                'sale_price' => $mapping->sale_price,
                'avg_cost' => $mapping->avg_cost,
            ];
        });

        return [
            'id' => $item->id,
            'item_name' => $item->item_name,
            'category_id' => $item->category_id,
            'category_name' => $item->category ? $item->category->name : null,
            'normal_price' => $item->normal_price,
            'sale_price' => $item->sale_price,
            'item_code' => $item->item_code,
            'type_id' => $item->type_id,
            'type_name' => $item->type ? $item->type->name : null,
            'item_status' => $item->item_status,
            'unit_id' => $item->unit,
            'unit_name' => $item->mainUnit ? $item->mainUnit->name : null,
            'sale_unit_id' => $item->sale_unit,
            'sale_unit_name' => $item->saleUnitRelation ? $item->saleUnitRelation->name : null,
            'purchase_unit_id' => $item->purchase_unit,
            'purchase_unit_name' => $item->purchaseUnitRelation ? $item->purchaseUnitRelation->name : null,
            'quantity' => $item->quantity,
            'opening_cost' => $item->opening_cost,
            'avg_cost' => $item->avg_cost,
            'reorder_point' => $item->reorder_point,
            'part_number' => $item->part_number,
            'picture' => $item->picture,
            'cogs_acc' => $item->cogs_acc,
            'income_acc' => $item->sale_acc,
            'asset_acc' => $item->asset_acc,
            'unit_mappings' => $unitMappings,
        ];
    }



    public function show($id)
    {
        $item = Products::with([
            'category',
            'type',
            'mainUnit',
            'saleUnitRelation',
            'purchaseUnitRelation',
            'unitMappings.uomUnit',
            'unitMappings.baseUnit',
        ])
        ->select(
            'id',
            'item_name',
            'category_id',
            'normal_price',
            'sale_price',
            'item_code',
            'type_id',
            'item_status',
            'unit',
            'sale_unit',
            'purchase_unit',
            'quantity',
            'opening_cost',
            'avg_cost',
            'reorder_point',
            'part_number',
            'picture',
            'cogs_acc',
            'sale_acc',
            'asset_acc',
        )
        ->find($id);

        if (!$item) {
            return response()->json(['message' => 'Item not found'], 404);
        }

        $unitMappings = $item->unitMappings->map(function ($mapping) {
            return [
                'id' => $mapping->id,
                'uom_id' => $mapping->uom_id,
                'uom_name' => $mapping->uomUnit ? $mapping->uomUnit->name : null,
                'unit_id' => $mapping->unit_id,
                'base_unit_name' => $mapping->baseUnit ? $mapping->baseUnit->name : null,
                'conv_from' => $mapping->conv_from,
                'conv_to' => $mapping->conv_to,
                'qty_on_hand' => $mapping->qty_on_hand,
                'sale_price' => $mapping->sale_price,
                'avg_cost' => $mapping->avg_cost,
            ];
        });

        return response()->json([
            'id' => $item->id,
            'item_name' => $item->item_name,
            'category_id' => $item->category_id,
            'category_name' => $item->category ? $item->category->name : null,
            'normal_price' => $item->normal_price,
            'sale_price' => $item->sale_price,
            'item_code' => $item->item_code,
            'type_id' => $item->type_id,
            'type_name' => $item->type ? $item->type->name : null,
            'item_status' => $item->item_status,
            'unit_id' => $item->unit,
            'unit_name' => $item->mainUnit ? $item->mainUnit->name : null,
            'sale_unit_id' => $item->sale_unit,
            'sale_unit_name' => $item->saleUnitRelation ? $item->saleUnitRelation->name : null,
            'purchase_unit_id' => $item->purchase_unit,
            'purchase_unit_name' => $item->purchaseUnitRelation ? $item->purchaseUnitRelation->name : null,
            'quantity' => $item->quantity,
            'opening_cost' => $item->opening_cost,
            'avg_cost' => $item->avg_cost,
            'reorder_point' => $item->reorder_point,
            'part_number' => $item->part_number,
            'picture' => $item->picture,
            'cogs_acc' => $item->cogs_acc,
            'income_acc' => $item->sale_acc,
            'asset_acc' => $item->asset_acc,
            'unit_mappings' => $unitMappings,
        ]);
    }
    public function allProducts()
    {
        
        return response()->json(['message' => 'All products']);
    }

public function store(Request $request)
    {
        // Validate request data
        $validated = $request->validate([
            'item_name' => 'required|string|max:250',
            'barcode' => 'string|max:100',
            'category_id' => 'required|integer|exists:category,id',
            'type_id' => 'required|integer|exists:type,id',
            'quantity' => 'nullable|integer',
            'part_number' => 'nullable|string|max:255',
            'reorder_point' => 'nullable|integer',
            'item_weight' => 'nullable|numeric',
            'opening_cost' => 'nullable|numeric',
            'normal_price' => 'nullable|numeric',
            'acc_cogs_id' => 'nullable|integer',
            'acc_income_id' => 'nullable|integer',
            'acc_asset_id' => 'nullable|integer',
            'acc_vendor_id' => 'nullable|integer',
            'entry_date' => 'nullable|date',
            'item_map_hidden_id' => 'nullable|integer',
            'item_color' => 'nullable|string',
            'item_size' => 'nullable|string',
            'item_brand' => 'nullable|string',
            'picture' => 'nullable|image|mimes:jpeg,png,jpg,gif|max:2048',
        ]);

        // Sanitize name
        $name = str_replace('&amp;', '&', $validated['item_name']);
        $name = str_replace('&quot;', '"', $name);
        $name = str_replace("'", "\'", $name);

        // Determine prices and quantity based on item type
        $normalPrice = $validated['type_id'] == 3 ? 0 : ($validated['opening_cost'] ?? 0);
        $avgCost = $validated['type_id'] == 3 ? 0 : ($validated['opening_cost'] ?? 0);
        $quantity = $validated['quantity'] ?? 0;
        $acc_cogs_id = isset($validated['acc_cogs_id']) && ($validated['acc_cogs_id'] ?? 0) != 0
        ? $validated['acc_cogs_id']
        : 2;
        $acc_income_id = isset($validated['acc_income_id']) && ($validated['acc_income_id'] ?? 0) != 0
        ? $validated['acc_income_id']
        : 5;
      $acc_asset_id = isset($validated['acc_asset_id']) && ($validated['acc_asset_id'] ?? 0) != 0
        ? $validated['acc_asset_id']
        : 1;
        $item_map_hidden_id = isset($validated['item_map_hidden_id']) ?? 0;
        $acc_vendor_id = isset($validated['acc_vendor_id']) ?? 0;
        // Get sort order (assuming a method to fetch the next order)
        $sortOrder = $this->getOrder($validated['category_id']);
        $reorderPoint = isset($validated['reorder_point']) ? $validated['reorder_point'] : 0;
       $barcode = '';
        if (!empty($validated['barcode']) && $validated['barcode'] != '0') {
            $barcode = str_replace("'", "\\'", $validated['barcode']);
        }
        // Create item
        $itemData = array_merge($validated, [
            'item_name' => $name,
            'item_code' => $barcode,
            'category_id' => $validated['category_id'],
            'type_id' => $validated['type_id'],
            'picture' => '',
            'sort_order' => $sortOrder,
            'quantity' => $quantity,
            'reorder_point' => $reorderPoint,
            'part_number' => $validated['part_number'],
            'normal_price' => $normalPrice,
            'weight' => $validated['item_weight'] ?? 0,
            'avg_cost' => $avgCost,
            'sale_price' => $validated['normal_price'] ?? 0,
            'cogs_acc' => $acc_cogs_id,
            'sale_acc' => $acc_income_id,
            'unit' => $request->input('_item_unit', '1'),
            'asset_acc' => $acc_asset_id,
            'item_map_id' => $item_map_hidden_id,
            'vendor' => $acc_vendor_id,
            'added_date' => $validated['entry_date'] ?? Carbon::now(),
            'sale_unit' => '1',
            'purchase_unit' => '1',
        ]);

        $item = Products::create($itemData);

        // Create unit mapping
        UnitMapping::create([
            'item_id' => $item->id,
            'uom_id' => 0,
            'unit_id' => 1,
            'conv_from' => 1,
            'conv_to' => 1,
            'qty_on_hand' => $quantity,
            'avg_cost' => number_format($validated['opening_cost'] ?? 0, 2, '.', ''),
            'sale_price' => number_format($validated['normal_price'] ?? 0, 2, '.', ''),
            'created_date' => Carbon::now(),
            'updated_date' => Carbon::now(),
        ]);

        // Create UOM barcode
        if (!empty($barcode))
        {
        UomBarcode::create([
                    'item_id' => $item->id,
                    'uom_id' => 0,
                    'barcode' => $barcode,
                    'upc' => 1,
                ]);
        }
      

        // Add journal entries if quantity is not zero and item_type is not 3
        if ($quantity != 0 && $validated['type_id'] != 3) {
            $totalAsset = $quantity * $normalPrice;
            $journal = AccountJournal::create([
                'acc_id' => $acc_asset_id,
                'journal_amount' => $totalAsset,
                'journal_details' => 'Item Stock Entry',
                'inv_id' => 0,
                'item_id' => $item->id,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'E',
                'time' => now()->format('H:i:s'),
                'item_type'=>'App\Models\Products',
                'entry_date' => $validated['entry_date'] ?? Carbon::now(),
            ]);
            ds($journal->journal_id);

            AccountJournal::create([
                'acc_id' => 6, // Assuming acc_id 6 is the counterpart account
                'journal_amount' => -$totalAsset,
                'journal_details' => 'Item Stock Entry',
                'inv_id' => 0,
                'ref_id' => $journal->journal_id,
                'currency_rate' => 1,
                'currency_id' => 1,
                'type' => 'E',
                'time' => now()->format('H:i:s'),
                'item_type'=>'App\Models\Products',
                'entry_date' => $validated['entry_date'] ?? Carbon::now(),
            ]);

            $journal->update(['ref_id' => $journal->journal_id]);
        }

        // Create item warehouse entry
        ItemWarehouse::create([
            'inv_id' => 0,
            'item_id' => $item->id,
            'qty' => $quantity,
            'conv_from' => 1,
            'warehouse_id' => 1,
            'unit_id' => $request->input('_item_unit', '1'),
            'invoice_type' => 6,
            'invoice_status' => '{{Opening Quantity}}',
            'inv_date' => Carbon::now(),
        ]);

        // Handle file upload
        $filePath = '';
        if ($request->hasFile('picture')) {
            $filePath = $request->file('picture')->store('pictures', 'public');
            $item->update(['picture' => $filePath]);
        }

        // Save custom fields
        if (!empty($validated['item_color'])) {
            CustomFieldsValue::create([
                'cust_field_id' => 1,
                'item_id' => $item->id,
                'cust_field_value' => $validated['item_color'],
            ]);
        }
        if (!empty($validated['item_size'])) {
            CustomFieldsValue::create([
                'cust_field_id' => 2,
                'item_id' => $item->id,
                'cust_field_value' => $validated['item_size'],
            ]);
        }
        if (!empty($validated['item_brand'])) {
            CustomFieldsValue::create([
                'cust_field_id' => 3,
                'item_id' => $item->id,
                'cust_field_value' => $validated['item_brand'],
            ]);
        }

        return response()->json([
            'id' => $item->id,
            'url' => $filePath,
        ], 201);
    }

    protected function getOrder($categoryId)
    {
        // Implement logic to get the next sort order for the category
        // This is a placeholder; adjust based on your needs
        $lastItem = Products::where('category_id', $categoryId)->orderBy('sort_order', 'desc')->first();
        return $lastItem ? $lastItem->sort_order + 1 : 1;
    }

     public function invoice_items(Request $request, CommonService $common)
    {
        // Inputs
        $search          = $request->boolean('search'); // not used directly but kept for parity
        $searchName      = trim((string) $request->input('search_name', ''));
        $searchCategory  = $request->input('search_category');     // id or '0'
        $searchBarcode   = trim((string) $request->input('search_barcode', ''));
        $query           = trim((string) $request->input('query', '')); // typeahead
        $searchType      = $request->input('search_type');          // type id
        $statusParam     = $request->input('status');               // 1/0 or null
        $searchStatus    = $request->input('search_status');        // 1/0 or null
        $pLevel          = $request->input('p_level');              // flag, just influences LIMIT in CI
        $start           = (int) $request->input('start', 0);
        $limit           = (int) $request->input('limit', 20);

        // Base query
        $q = DB::table('item as i')
            ->leftJoin('type as t', 'i.type_id', '=', 't.id')
            ->leftJoin('category as c', 'i.category_id', '=', 'c.id');

        // Status (same branching as CI: default active)
        if (!is_null($statusParam) || (string)$searchStatus === '1') {
            $q->where('i.item_status', 1);
        } elseif ((string)$searchStatus === '0') {
            $q->where('i.item_status', 0);
        } else {
            $q->where('i.item_status', 1);
        }

        // Name contains
        if ($searchName !== '') {
            $q->where('i.item_name', 'like', "%{$searchName}%");
        }

        // Category
        if (!is_null($searchCategory) && (string)$searchCategory !== '0' && $searchCategory !== '') {
            $q->where('i.category_id', $searchCategory);
        }

        // search_type
        if (!is_null($searchType) && $searchType !== '') {
            $q->where('i.type_id', $searchType);
        } else {
            $q->whereNotNull('i.type_id'); // CI had "i.type_id != ''"
        }

        // If search_barcode provided, join barcodes and filter LIKE
        if ($searchBarcode !== '') {
            $q->leftJoin('uom_barcodes as uom_b', 'uom_b.item_id', '=', 'i.id')
              ->where('uom_b.barcode', 'like', '%' . str_replace("'", "\\'", $searchBarcode) . '%');
        }

        // If "query" provided, prefer item_name LIKE "query"
        if ($query !== '') {
            $q->where('i.item_name', 'like', "%{$query}%");
        }

        // Count (for the primary pass)
        $countQ = clone $q;
        $totalPrimary = (int) $countQ
            ->selectRaw('COUNT(*) as total')
            ->value('total');

        // ORDER & LIMIT rules (mirror CI)
        if ($query !== '') {
            // Count purely by item_name LIKE query (CI did SELECT COUNT(id) FROM item WHERE item_name like '%query%')
            $nameCount = (int) DB::table('item')
                ->where('item_name', 'like', "%{$query}%")
                ->count();

            if ($nameCount > 25) {
                $q->orderBy('i.item_name', 'asc')->limit(20);
            } else {
                $q->orderBy('i.item_name', 'asc'); // no limit
            }
        } else {
            $q->orderBy('i.item_name', 'asc')->offset($start)->limit($limit);
        }

        // Select fields (as in CI)
        $rows = $q->select([
                'i.*',
                't.name as type_name',
                'c.name as cat_name',
            ])
            ->get();

        $total = $totalPrimary;

        // If total==0 and query present, fallback to exact barcode search (like CI second pass)
        if ($total === 0 && $query !== '') {
            $q2 = DB::table('item as i')
                ->leftJoin('type as t', 'i.type_id', '=', 't.id')
                ->leftJoin('category as c', 'i.category_id', '=', 'c.id')
                ->leftJoin('uom_barcodes as uom_b', 'uom_b.item_id', '=', 'i.id');

            // Status logic again
            if (!is_null($statusParam) || (string)$searchStatus === '1') {
                $q2->where('i.item_status', 1);
            } elseif ((string)$searchStatus === '0') {
                $q2->where('i.item_status', 0);
            } else {
                $q2->where('i.item_status', 1);
            }

            // carry search filters (except name; now barcode exact)
            if ($searchName !== '') {
                $q2->where('i.item_name', 'like', "%{$searchName}%");
            }
            if (!is_null($searchCategory) && (string)$searchCategory !== '0' && $searchCategory !== '') {
                $q2->where('i.category_id', $searchCategory);
            }

            // exact barcode == query + type_id=1
            $q2->where('uom_b.barcode', str_replace("'", "\\'", $query))
               ->where('i.type_id', 1);

            $countQ2 = clone $q2;
            $total = (int) $countQ2
                ->selectRaw('COUNT(*) as total')
                ->value('total');

            $rows = $q2->select([
                    'i.*',
                    't.name as type_name',
                    'c.name as cat_name',
                ])
                ->orderBy('i.item_name', 'asc')
                ->offset($start)
                ->limit($limit)
                ->get();
        }

        // Enrich & shape response like your CI fetchItems()
        $wareId = 0; // same default
        $items = [];
        foreach ($rows as $r) {
            // Decode entities similar to CI replacements
            $itemName = html_entity_decode((string) $r->item_name, ENT_QUOTES);

            $qtyDetail = $common->getSingleItemQtyDetail((int)$r->id, $wareId);
            $qtyOnHand = $qtyDetail['QtyOnHand'] ?? '0';

            $items[] = [
                'id'                 => (int) $r->id,
                'item'               => $itemName,
                'item_status'        => ((int)$r->item_status === 1) ? 'Active' : 'Deactive', // or Lang::get(...)
                'type'               => (int) $r->type_id,
                'weight'             => (float) ($r->weight ?? 0),
                'qty'                => (string) $qtyOnHand,
                'category'           => (string) ($r->cat_name ?? ''),
                'nprice'             => (float) ($r->normal_price ?? 0),
                'navg_cost'          => (float) ($r->avg_cost ?? 0),
                'sprice'             => (float) ($r->sale_price ?? 0),
                'sale_unit'          => (string) ($r->sale_unit ?? ''),
                'purchase_unit'      => (string) ($r->purchase_unit ?? ''),
                'sale_item_uom'      => (string) ($r->sale_unit ?? ''),
                'purchase_item_uom'  => (string) ($r->purchase_unit ?? ''),
                'barcode'            => (string) ($r->item_code ?? ''),
                'item_status_id'     => (int) $r->item_status,
                'item_units'         => $common->getUnits((int)$r->id),
                'item_Plevel'        => $common->getPriceLevel((int)$r->id),
                'item_warehouses'    => $common->getItemWarehouses((int)$r->id, (int)($r->type_id ?? 0)),
            ];
        }

        return response()->json([
            'totalCount' => $total,
            'items'      => $items,
        ]);
    }

public function search(Request $req, CommonService $common)
{
    $q       = trim((string) $req->query('q', ''));
    $page    = max(1, (int) $req->query('page', 1));
    $limit   = min(100, max(1, (int) $req->query('limit', 20)));
    $offset  = ($page - 1) * $limit;

    // Optional filters
    $catId   = $req->query('search_category');
    $typeId  = $req->query('search_type');
    $barcode = trim((string) $req->query('search_barcode', ''));

    $base = DB::table('item as i')
        ->leftJoin('category as c', 'c.id', '=', 'i.category_id')
        ->leftJoin('type as t', 't.id', '=', 'i.type_id');

    if ($barcode !== '') {
        // Join only when needed
        $base->leftJoin('uom_barcodes as uom_b', 'uom_b.item_id', '=', 'i.id')
             ->where('uom_b.barcode', 'LIKE', '%' . addcslashes($barcode, '%_') . '%');
    }

    // Status default = active
    $base->where('i.item_status', 1);

    if ($q !== '') {
        $base->where('i.item_name', 'LIKE', '%' . addcslashes($q, '%_') . '%');
    }
    if (!empty($catId) && $catId !== '0') {
        $base->where('i.category_id', (int) $catId);
    }
    if (isset($typeId) && $typeId !== '') {
        $base->where('i.type_id', (int) $typeId);
    }

    // Count first
    $total = (clone $base)->count('i.id');

    $rows = $base
        ->orderBy('i.item_name', 'asc')
        ->offset($offset)
        ->limit($limit)
        ->get([
            'i.id',
            'i.item_name',
            'i.item_code',
            'i.unit',
            'i.avg_cost',
            'i.opening_cost',
            DB::raw('COALESCE(i.sale_price, 0) as sale_price'),
            DB::raw('COALESCE(i.normal_price, 0) as normal_price'),
            'i.type_id',
            'c.name as cat_name',
        ]);

    // Define wareId before use
    $wareId = 1; // Default warehouse ID

    return response()->json([
        'totalCount' => $total,
        'items' => $rows->map(function ($r) use ($common, $wareId) {
            $qtyDetail = $common->getSingleItemQtyDetail((int) $r->id, $wareId);
            $qtyOnHand = isset($qtyDetail['QtyOnHand']) ? (float) $qtyDetail['QtyOnHand'] : 0;

            // Get UOMs for this item from unit_mapping table
            $uoms = DB::table('unit_mapping')
                ->leftJoin('units', 'units.id', '=', 'unit_mapping.unit_id')
                ->where('unit_mapping.item_id', $r->id)
                ->select(
                    'units.name',
                    'unit_mapping.sale_price as price',
                    'unit_mapping.conv_from'
                )
                ->get()
                ->map(function($uom) {
                    return [
                        'uom' => $uom->name,
                        'price' => (float) $uom->price,
                        'conv_from' => (float) $uom->conv_from
                    ];
                })
                ->toArray();

            // Get the base unit name
            $baseUnit = DB::table('units')
                ->where('id', $r->unit)
                ->value('name') ?? 'Unit';

            return [
                'id'            => (int) $r->id,
                'item'          => $r->item_name,
                'item_name'     => $r->item_name,
                'barcode'       => $r->item_code ?? '',
                'price'         => (float) $r->sale_price, // Main price for frontend
                'sprice'        => (float) $r->sale_price,
                'nprice'        => (float) $r->normal_price,
                'purchase_cost' => (float) ($r->avg_cost ?? $r->opening_cost ?? 0),
                'type_id'       => (int) $r->type_id,
                'cat_name'      => $r->cat_name,
                'qtyOnHand'     => $qtyOnHand,
                'uom_unit'      => (int) $r->unit,
                'unit_name'     => $baseUnit,
                'conv_from'     => 1,
                'uoms'          => !empty($uoms) ? $uoms : [
                    [
                        'uom'       => $baseUnit,
                        'price'     => (float) $r->sale_price,
                        'conv_from' => 1
                    ]
                ],
            ];
        })->toArray(),
    ]);
}

    /**
     * Item detail + item_units (UOM list).
     * Returns keys your UI expects: id, item_name, sprice, nprice, item_units[]
     */
 public function show_by_id(int $id, CommonService $common)
{
    $item = DB::table('item')
        ->where('id', $id)
        ->first([
            'id',
            'item_name',
            DB::raw('COALESCE(sale_price, 0) as sprice'),
            DB::raw('COALESCE(normal_price, 0) as nprice'),
        ]);

    if (!$item) {
        return response()->json(['message' => 'Item not found'], 404);
    }

    $units = $this->fetchUnits($id);
    $wareId = 1; // Default warehouse ID
    $qtyDetail = $common->getSingleItemQtyDetail($id, $wareId);
    $qtyOnHand = isset($qtyDetail['QtyOnHand']) ? (float) $qtyDetail['QtyOnHand'] : 0;

    return response()->json([
        'id'         => (int) $item->id,
        'item'       => $item->item_name, // For legacy mapping
        'item_name'  => $item->item_name,
        'sprice'     => (float) $item->sprice,
        'nprice'     => (float) $item->nprice,
        'item_units' => $units,
        'qtyOnHand'  => $qtyOnHand, // Added qtyOnHand
    ]);
}
    /**
     * UOM list only (fallback endpoint used by UI).
     */
    public function units(int $id)
    {
        return response()->json($this->fetchUnits($id));
    }

    /**
     * Equivalent to your CI getUnits() (rewritten for Laravel).
     * SELECT um..., u.name, i.normal_price*um.conv_from as nprice, SUM(w.qty*w.conv_from/um.conv_from) conv_qty ...
     */
private function fetchUnits(int $itemId): array
{
    // If you store per-warehouse qty in item_warehouse, this matches your CI SUM logic.
    $rows = DB::table('unit_mapping as um')
        ->leftJoin('units as u', 'u.id', '=', 'um.unit_id')
        ->leftJoin('item as i', 'i.id', '=', 'um.item_id')
        ->leftJoin('item_warehouse as w', function ($join) use ($itemId) {
            $join->on('w.item_id', '=', 'um.item_id');
        })
        ->where('um.item_id', $itemId)
        ->groupBy('um.item_id', 'um.unit_id', 'um.uom_id', 'um.conv_from', 'u.name', 'u.id', 'um.sale_price', 'i.normal_price')  // Added um.item_id here
        ->orderBy('um.uom_id')
        ->get([
            DB::raw('um.item_id as item_id'),  // Reverted to plain reference now that it's in GROUP BY
            DB::raw('um.uom_id as uom_id'),
            DB::raw('um.unit_id as unit_id'),
            DB::raw('COALESCE(SUM(w.qty * w.conv_from / NULLIF(um.conv_from,0)), 0) AS conv_qty'),
            DB::raw('COALESCE(um.sale_price,0) as sprice'),
            DB::raw('(COALESCE(i.normal_price,0) * COALESCE(um.conv_from,1)) as nprice'),
            DB::raw('COALESCE(um.conv_from,1) as conv_from'),
            DB::raw('COALESCE(u.name, "") as unit_name'),
        ]);

    return $rows->map(function ($r) {
        return [
            'item_id'   => (int) $r->item_id,
            'uom_id'    => (int) $r->uom_id,
            'unit_id'   => (int) $r->unit_id,
            'unit_name' => (string) $r->unit_name,
            'conv_from' => (float) $r->conv_from,
            'sprice'    => (float) $r->sprice,
            'nprice'    => (float) $r->nprice,
            'conv_qty'  => (float) $r->conv_qty,
        ];
    })->all();
}

    public function reportItems(Request $request): JsonResponse
    {
        // Get pagination and search parameters
        $perPage = $request->input('per_page', 50); // Default 50 items per page
        $search = $request->input('search', '');
        
        $query = Products::with([
            'category',
            'type',
            'mainUnit',
            'saleUnitRelation',
            'purchaseUnitRelation',
            'unitMappings.uomUnit',
            'unitMappings.baseUnit',
        ])
        ->select(
            'id',
            'item_name',
            'category_id',
            'normal_price',
            'sale_price',
            'item_code',
            'type_id',
            'item_status',
            'unit',
            'sale_unit',
            'purchase_unit',
            'quantity',
            'opening_cost',
            'avg_cost',
            'reorder_point',
            'part_number',
            'picture',
            'cogs_acc',
            'sale_acc',
            'asset_acc',
        );

        // Apply search filter if provided
        if (!empty($search)) {
            $query->where(function($q) use ($search) {
                $q->where('item_name', 'LIKE', "%{$search}%")
                  ->orWhere('item_code', 'LIKE', "%{$search}%")
                  ->orWhere('part_number', 'LIKE', "%{$search}%");
            });
        }

        // Order by item name for consistent results
        $query->orderBy('item_name', 'asc');

        // Check if pagination is requested
        if ($request->has('page')) {
            // Paginated response
            $items = $query->paginate($perPage);
            
            return response()->json([
                'data' => $items->map(function ($item) {
                    return $this->formatItem($item);
                }),
                'current_page' => $items->currentPage(),
                'per_page' => $items->perPage(),
                'total' => $items->total(),
                'last_page' => $items->lastPage(),
                'from' => $items->firstItem(),
                'to' => $items->lastItem(),
            ]);
        }

        // Non-paginated response (backward compatibility)
        $items = $query->get()->map(function ($item) {
            return $this->formatItem($item);
        });

        return response()->json($items);
    }

     private function formatItem($item): array
    {
        $unitMappings = $item->unitMappings->map(function ($mapping) {
            return [
                'id' => $mapping->id,
                'uom_id' => $mapping->uom_id,
                'uom_name' => $mapping->uomUnit ? $mapping->uomUnit->name : null,
                'unit_id' => $mapping->unit_id,
                'base_unit_name' => $mapping->baseUnit ? $mapping->baseUnit->name : null,
                'conv_from' => $mapping->conv_from,
                'conv_to' => $mapping->conv_to,
                'qty_on_hand' => $mapping->qty_on_hand,
                'sale_price' => $mapping->sale_price,
                'avg_cost' => $mapping->avg_cost,
            ];
        });

        return [
            'id' => $item->id,
            'item_name' => $item->item_name,
            'category_id' => $item->category_id,
            'category_name' => $item->category ? $item->category->name : null,
            'normal_price' => $item->normal_price,
            'sale_price' => $item->sale_price,
            'item_code' => $item->item_code,
            'type_id' => $item->type_id,
            'type_name' => $item->type ? $item->type->name : null,
            'item_status' => $item->item_status,
            'unit_id' => $item->unit,
            'unit_name' => $item->mainUnit ? $item->mainUnit->name : null,
            'sale_unit_id' => $item->sale_unit,
            'sale_unit_name' => $item->saleUnitRelation ? $item->saleUnitRelation->name : null,
            'purchase_unit_id' => $item->purchase_unit,
            'purchase_unit_name' => $item->purchaseUnitRelation ? $item->purchaseUnitRelation->name : null,
            'quantity' => $item->quantity,
            'opening_cost' => $item->opening_cost,
            'avg_cost' => $item->avg_cost,
            'reorder_point' => $item->reorder_point,
            'part_number' => $item->part_number,
            'picture' => $item->picture,
            'cogs_acc' => $item->cogs_acc,
            'income_acc' => $item->sale_acc,
            'asset_acc' => $item->asset_acc,
            'unit_mappings' => $unitMappings,
        ];
    }



}
