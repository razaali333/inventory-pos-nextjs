<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Products extends Model
{
    use HasFactory;

    protected $table = 'item';

    protected $fillable = [
        'item_name',
        'item_code',
        'category_id',
        'sort_order',
        'type_id',
        'quantity',
        'part_number',
        'markup',
        'picture',
        'opening_cost',
        'avg_cost',
        'normal_price',
        'sale_price',
        'weight',
        'added_date',
        'item_status',
        'cogs_acc',
        'sale_acc',
        'asset_acc',
        'reorder_point',
        'unit', // This will be the ID of the main unit from 'units' table
        'item_map_id', // This seems to be for a single unit mapping, which might be less flexible. Let's use a hasMany relationship for multiple UOMs if that's the goal.
        'vendor',
        'sale_unit', // This will be the ID of the sale unit from 'units' table
        'purchase_unit', // This will be the ID of the purchase unit from 'units' table
    ];

    // Relationship with Category
    public function category()
    {
        return $this->belongsTo(ProductCategory::class);
    }

    // Relationship with Type
    public function type()
    {
        return $this->belongsTo(ProductType::class, 'type_id');
    }

    // Relationship to the main unit of the product (e.g., 'ea')
    public function mainUnit()
    {
        return $this->belongsTo(Units::class, 'unit'); // 'unit' column in 'item' table stores the ID
    }

    // Relationship to the sale unit of the product
    public function saleUnitRelation()
    {
        return $this->belongsTo(Units::class, 'sale_unit');
    }

    // Relationship to the purchase unit of the product
    public function purchaseUnitRelation()
    {
        return $this->belongsTo(Units::class, 'purchase_unit');
    }

    // Relationship for multiple Unit Mappings (UOM 1, 2, 3)
    public function unitMappings()
    {
        return $this->hasMany(UnitMapping::class, 'item_id');
    }

    // Relationships (to be defined based on your schema)

    public function uomBarcodes()
    {
        return $this->hasMany(UomBarcode::class, 'item_id');
    }

    public function customFieldsValues()
    {
        return $this->hasMany(CustomFieldsValue::class, 'item_id');
    }

    public function itemWarehouses()
    {
        return $this->hasMany(ItemWarehouse::class, 'item_id');
    }
}