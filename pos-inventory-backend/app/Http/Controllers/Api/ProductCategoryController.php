<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ProductCategory;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
class ProductCategoryController extends Controller
{
    //Get all categories
    public function index(): JsonResponse
    {
        $categories = ProductCategory::all();
        return response()->json($categories, 200);
    }
}
