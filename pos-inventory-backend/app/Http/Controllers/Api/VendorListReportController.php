<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;

class VendorListReportController extends Controller
{
    /**
     * Generate Vendor List Report
     * Report ID: 21
     * Shows a list of all vendors with contact information
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function getVendors(Request $request): JsonResponse
    {
        $request->validate([
            'report_name' => 'required|string',
            'end_date' => 'required|string',
            'vendor_id' => 'nullable|string',
        ]);

        $postData = $request->all();
        
        $report = [
            'report_id' => '21',
            'report_name' => $postData['report_name'],
            'end_date' => $postData['end_date'],
            'company_name' => config('app.company_name', 'Company Name'),
            'records' => []
        ];

        $reportLines = $this->getVendorsList($postData);

        $sno = 1;
        foreach ($reportLines as $result) {
            $report['records'][] = [
                'sno' => $sno,
                'vendor_name' => $result->vendor_name,
                'vendor_mobile' => $result->vendor_mobile ?? '',
                'vendor_phone' => $result->vendor_phone ?? '',
                'is_type' => 'vendor'
            ];
            $sno++;
        }

        return response()->json($report);
    }

    /**
     * Get vendors list with optional filter
     */
    private function getVendorsList(array $data)
    {
        $dateRange = 'vendor_id > 0';
        $searchVendor = '';

        // Vendor filter
        if (isset($data['vendor_id']) && $data['vendor_id'] != '-1') {
            $searchVendor = " AND vendor_id = '{$data['vendor_id']}'";
        }

        $sql = "SELECT *
                FROM vendor
                WHERE {$dateRange} {$searchVendor}
                ORDER BY vendor_name";

        return collect(DB::select($sql));
    }
}