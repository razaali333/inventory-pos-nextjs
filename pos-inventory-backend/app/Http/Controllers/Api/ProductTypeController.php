<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ProductType;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductTypeController extends Controller
{
    // get all product types
    public function index(): JsonResponse
    {
        $types = ProductType::all();
        return response()->json($types, 200);
    }
}
