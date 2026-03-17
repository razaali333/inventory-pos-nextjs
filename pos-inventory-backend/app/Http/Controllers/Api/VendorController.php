<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Vendor;
use App\Models\AccountChart;
use App\Models\AccountJournal;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class VendorController extends Controller
{
    /**
     * Display a listing of the vendors.
     *
     * @return JsonResponse
     */
    public function index(): JsonResponse
    {
        $vendors = Vendor::with('account')->get()->map(function ($vendor) {
            return [
                'id' => (string) $vendor->vendor_id,
                'vendorName' => $vendor->formatted_name,
                'openingBalance' => $vendor->opening_balance,
                'currentBalance' => $vendor->current_balance,
                'address' => $vendor->vendor_address ?? '',
                'paymentTerms' => '', // Not in vendor model
                'contact' => [
                    'name' => $vendor->vendor_ct_name ?? '',
                    'phone' => $vendor->vendor_phone ?? '',
                    'mobile' => $vendor->vendor_mobile ?? '',
                    'fax' => $vendor->vendor_fax ?? '',
                    'email' => $vendor->vendor_email ?? '',
                ],
                'createdAt' => $vendor->created_at->toISOString(),
            ];
        });
        
        return response()->json([
            'success' => true,
            'data' => $vendors
        ]);
    }

    /**
     * Store a newly created vendor in storage.
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function store(Request $request): JsonResponse
    {
        // Check if vendor name already exists
        if ($this->checkNameExists($request)) {
            return response()->json([
                'success' => false,
                'msg' => 'Vendor name already exists'
            ], 422);
        }

        try {
            DB::beginTransaction();
            
            if (!isset($request->vendor_hidden_id) || $request->vendor_hidden_id == 0) {
                $result = $this->saveVendor($request);
            } else {
                $result = $this->updateVendor($request);
            }
            
            DB::commit();
            
            return response()->json([
                'success' => true,
                'msg' => 'Vendor saved successfully',
                'data' => $this->fetchVendors(),
                'accounts' => $this->getAccountArray(),
                'obj_id' => $result
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'msg' => 'Failed to save vendor: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Check if vendor name already exists
     *
     * @param Request $request
     * @return bool
     */
    private function checkNameExists(Request $request): bool
    {
        $name = $request->vendor_name ?? '';
        $name = str_replace("&amp;", '&', $name);
        $name = str_replace("&quot;", '"', $name);
        
        $query = Vendor::where('vendor_name', $name);
        
        // If updating, exclude the current vendor
        if (isset($request->vendor_hidden_id) && $request->vendor_hidden_id != 0) {
            $query->where('vendor_id', '!=', $request->vendor_hidden_id);
        }
        
        return $query->exists();
    }

    /**
     * Save a new vendor
     *
     * @param Request $request
     * @return int
     */
  private function saveVendor(Request $request): int
{
    // ds("Reached saveVendor method",$request->all());
    $contactName = $request->vendorName ?? null;
    $phone = $request->vendor_phone ?? null;
    $mobile = $request->vendor_mobile ?? null;
    $email = $request->vendor_email ?? null;
    $fax = $request->vendor_fax ?? null;
    $address = $request->vendor_address ?? null;
    
    // Process vendor name
    $result = str_replace("&amp;", '&', $request->vendorName);
    $name = str_replace("&quot;", '"', $result);
    
    // Create vendor
    $vendor = Vendor::create([
        'vendor_name' => $name,
        'vendor_ct_name' => $contactName,
        'vendor_phone' => $phone,
        'vendor_mobile' => $mobile,
        'vendor_email' => $email,
        'vendor_fax' => $fax,
        'vendor_address' => $address,
        'vendor_status' => 1,
    ]);
    
    $vendorId = $vendor->vendor_id;
    
    // Create account chart entry
    $openingBalance = $request->openingBalance ?? 0; // Default to 1000 based on image
    $currentBalance = $request->currentBalance ?? 0;   // Default to 0 based on image
    $account = AccountChart::create([
        'acc_name' => 'VENDOR_' . $name . '(V)',
        'acc_description' => $contactName,
        'acc_type_id' => 2,
        'opening_balance' => $openingBalance,
        'balance' => $currentBalance,
        'acc_status' => 1,
        'last_changed' => now()
    ]);
    
    $accountId = $account->acc_id;
    
    // Update vendor with account ID
    $vendor->update(['vendor_acc_id' => $accountId]);
    
    // Create journal entries for opening balance if not zero
    if ($openingBalance != 0) {
        $totalAsset = $openingBalance;
        
        // First journal entry
        $journal1 = AccountJournal::create([
            'acc_id' => 9,
            'journal_amount' => $totalAsset,
            'journal_details' => 'Vendor opening balance',
            'inv_id' => 0,
            'item_id' => $vendorId,
            'currency_rate' => 1,
            'currency_id' => 1,
            'type' => 'VEND_OB',
            'time' => now()->format('H:i:s'),
            'entry_date' => now()
        ]);
        
        $lastJournalId = $journal1->journal_id;
        
        // Update ref_id
        $journal1->update(['ref_id' => $lastJournalId]);
        
        // Second journal entry
        AccountJournal::create([
            'acc_id' => $accountId,
            'journal_amount' => -1 * $totalAsset,
            'journal_details' => 'Vendor opening balance',
            'inv_id' => 0,
            'item_id' => $vendorId,
            'ref_id' => $lastJournalId,
            'currency_rate' => 1,
            'currency_id' => 1,
            'type' => 'VEND_OB',
            'time' => now()->format('H:i:s'),
            'entry_date' => now()
        ]);
    }
    
    return $vendorId;
}

    /**
     * Update an existing vendor
     *
     * @param Request $request
     * @return int
     */
    private function updateVendor(Request $request): int
    {
        $contactName = $request->vendor_ct_name ?? null;
        $vendorAccId = $request->vendor_acc_id ?? null;
        $phone = $request->vendor_phone ?? null;
        $mobile = $request->vendor_mobile ?? null;
        $email = $request->vendor_email ?? null;
        $fax = $request->vendor_fax ?? null;
        $address = $request->vendor_address ?? null;
        
        // Process vendor name
        $result = str_replace("&amp;", '&', $request->vendor_name);
        $name = str_replace("&quot;", '"', $result);
        
        // Update vendor
        $vendor = Vendor::find($request->vendor_hidden_id);
        $vendor->update([
            'vendor_name' => $name,
            'vendor_ct_name' => $contactName,
            'vendor_phone' => $phone,
            'vendor_mobile' => $mobile,
            'vendor_email' => $email,
            'vendor_fax' => $fax,
            'vendor_address' => $address,
        ]);
        
        // Update account chart
        AccountChart::where('acc_id', $request->vendor_acc_id)->update([
            'acc_name' => 'VENDOR_' . $request->vendor_name . '(V)',
            'opening_balance' => $request->vendor_obalance ?? 0,
            'balance' => $request->vendor_obalance ?? 0
        ]);
        
        $accountId = $request->vendor_acc_id;
        
        // Check if opening balance journal entries exist
        $existingJournal = AccountJournal::where('acc_id', $accountId)
            ->where('type', 'VEND_OB')
            ->first();
            
        if (!$existingJournal) {
            // Create new journal entries if they don't exist
            if ($request->vendor_obalance != 0) {
                $totalAsset = $request->vendor_obalance;
                $vendorId = $request->vendor_hidden_id;
                
                // First journal entry
                $journal1 = AccountJournal::create([
                    'acc_id' => 9,
                    'journal_amount' => $totalAsset,
                    'journal_details' => 'Vendor opening balance',
                    'inv_id' => 0,
                    'item_id' => $vendorId,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'VEND_OB',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => now()
                ]);
                
                $lastJournalId = $journal1->journal_id;
                
                // Update ref_id
                $journal1->update(['ref_id' => $lastJournalId]);
                
                // Second journal entry
                AccountJournal::create([
                    'acc_id' => $accountId,
                    'journal_amount' => -1 * $totalAsset,
                    'journal_details' => 'Vendor opening balance',
                    'inv_id' => 0,
                    'item_id' => $vendorId,
                    'ref_id' => $lastJournalId,
                    'currency_rate' => 1,
                    'currency_id' => 1,
                    'type' => 'VEND_OB',
                    'time' => now()->format('H:i:s'),
                    'entry_date' => now()
                ]);
            }
        } else {
            // Update existing journal entries
            if ($request->vendor_obalance != 0) {
                $totalAsset = $request->vendor_obalance;
                
                // Update vendor account journal
                AccountJournal::where('acc_id', $accountId)
                    ->where('type', 'VEND_OB')
                    ->update(['journal_amount' => $totalAsset]);
                
                // Get the reference journal ID
                $refJournal = AccountJournal::where('acc_id', $accountId)
                    ->where('type', 'VEND_OB')
                    ->first();
                
                $lastJournalId = $refJournal->journal_id;
                
                // Update the corresponding journal entry
                AccountJournal::where('acc_id', 9)
                    ->where('ref_id', $lastJournalId)
                    ->where('type', 'VEND_OB')
                    ->update(['journal_amount' => -1 * $totalAsset]);
            }
        }
        
        return $request->vendor_hidden_id;
    }

    /**
     * Fetch and format vendor data
     *
     * @return array
     */
    private function fetchVendors(): array
    {
        $vendors = Vendor::with('account')->get();
        $vendorArray = ['vendors' => []];
                       
        foreach ($vendors as $vendor) {
            // Replace special characters in vendor name
            $res = str_replace("&amp;", '&', $vendor->vendor_name);
            $vendorName = str_replace("&quot;", '"', $res);
            
            $vendorArray['vendors'][] = [
                'vendor_id' => $vendor->vendor_id,
                'vendor_name' => $vendorName,
                'vendor_acc_id' => $vendor->vendor_acc_id,
                'vendor_contact' => $vendor->vendor_ct_name,
                'vendor_phone' => $vendor->vendor_phone,
                'vendor_mobile' => $vendor->vendor_mobile,
                'vendor_fax' => $vendor->vendor_fax,
                'vendor_email' => $vendor->vendor_email,
                'vendor_address' => $vendor->vendor_address,
                'opening_balance' => $vendor->opening_balance,
                'current_balance' => $vendor->current_balance,
                'vendor_status_id' => $vendor->vendor_status,
                'vendor_status' => $vendor->vendor_status == 1 ? 'Enabled' : 'Disabled'
            ];
        }
        
        return $vendorArray;
    }

    /**
     * Get account array
     *
     * @return array
     */
    private function getAccountArray(): array
    {
        $accounts = AccountChart::with('accountType')->get();
        $accountsArray = ['accounts' => []];
        
        foreach ($accounts as $account) {
            // Replace special characters in account name
            $res = str_replace("&amp;", '&', $account->acc_name);
            $vendorAcc = str_replace("&quot;", '"', $res);
            
            $accountsArray['accounts'][] = [
                'id' => $account->acc_id,
                'acc_name' => $vendorAcc,
                'acc_type' => $account->accountType->acc_type_name ?? '',
                'acc_desc' => $account->acc_description,
                'acc_status' => $account->acc_status == 1 ? 'Enabled' : 'Disabled',
                'acc_balance' => $account->balance,
                'acc_type_id' => $account->acc_type_id,
                'acc_status_id' => $account->acc_status
            ];
        }
        
        return $accountsArray;
    }

    /**
     * Display the specified vendor.
     *
     * @param int $id
     * @return JsonResponse
     */
    public function show(int $id): JsonResponse
    {
        $vendor = Vendor::with('account')->find($id);
        
        if (!$vendor) {
            return response()->json([
                'success' => false,
                'message' => 'Vendor not found'
            ], 404);
        }

        $responseVendor = [
            'id' => (string) $vendor->vendor_id,
            'vendorName' => $vendor->formatted_name,
            'openingBalance' => $vendor->opening_balance,
            'currentBalance' => $vendor->current_balance,
            'address' => $vendor->vendor_address ?? '',
            'paymentTerms' => '', // Not in vendor model
            'contact' => [
                'name' => $vendor->vendor_ct_name ?? '',
                'phone' => $vendor->vendor_phone ?? '',
                'mobile' => $vendor->vendor_mobile ?? '',
                'fax' => $vendor->vendor_fax ?? '',
                'email' => $vendor->vendor_email ?? '',
            ],
            'createdAt' => $vendor->created_at->toISOString(),
        ];

        return response()->json([
            'success' => true,
            'data' => $responseVendor
        ]);
    }

    /**
     * Update the specified vendor in storage.
     *
     * @param Request $request
     * @param int $id
     * @return JsonResponse
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $vendor = Vendor::find($id);
        
        if (!$vendor) {
            return response()->json([
                'success' => false,
                'message' => 'Vendor not found'
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'vendor_name' => 'required|string|max:255',
            'vendor_obalance' => 'required|numeric',
            'vendor_address' => 'nullable|string',
            'vendor_ct_name' => 'nullable|string|max:255',
            'vendor_phone' => 'nullable|string|max:20',
            'vendor_mobile' => 'nullable|string|max:20',
            'vendor_fax' => 'nullable|string|max:20',
            'vendor_email' => 'nullable|email|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation errors',
                'errors' => $validator->errors()
            ], 422);
        }

        try {
            DB::beginTransaction();
            
            $result = $this->updateVendor($request);
            
            DB::commit();
            
            return response()->json([
                'success' => true,
                'message' => 'Vendor updated successfully',
                'data' => $this->fetchVendors(),
                'accounts' => $this->getAccountArray(),
                'obj_id' => $result
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Failed to update vendor: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Remove the specified vendor from storage.
     *
     * @param int $id
     * @return JsonResponse
     */
    public function destroy(int $id): JsonResponse
    {
        $vendor = Vendor::find($id);
        
        if (!$vendor) {
            return response()->json([
                'success' => false,
                'message' => 'Vendor not found'
            ], 404);
        }

        try {
            DB::beginTransaction();
            
            // Check if vendor has related purchase orders
            if ($vendor->purchaseOrders()->exists()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot delete vendor. Vendor has related purchase orders.'
                ], 422);
            }

            // Delete vendor account
            if ($vendor->vendor_acc_id) {
                AccountChart::where('acc_id', $vendor->vendor_acc_id)->delete();
                // Delete related journal entries
                AccountJournal::where('acc_id', $vendor->vendor_acc_id)->delete();
                AccountJournal::where('ref_id', $vendor->vendor_acc_id)->delete();
            }

            $vendor->delete();
            
            DB::commit();
            
            return response()->json([
                'success' => true,
                'message' => 'Vendor deleted successfully',
                'data' => $this->fetchVendors(),
                'accounts' => $this->getAccountArray()
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete vendor: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Get all vendors for dropdown/select.
     *
     * @return JsonResponse
     */
    public function allVendors(): JsonResponse
    {
        $vendors = Vendor::select('vendor_id', 'vendor_name', 'vendor_mobile', 'vendor_address')
            ->orderBy('vendor_name', 'asc')
            ->get()
            ->map(function ($vendor) {
                return [
                    'id' => (string) $vendor->vendor_id,
                    'vendorName' => $vendor->formatted_name,
                    'mobile' => $vendor->vendor_mobile ?? '',
                    'address' => $vendor->vendor_address ?? '',
                ];
            });
            
        return response()->json([
            'success' => true,
            'data' => $vendors
        ]);
    }

    /**
     * Get detailed vendor information (equivalent to getVendors in CodeIgniter)
     *
     * @return JsonResponse
     */
    public function getVendors(): JsonResponse
    {
        $vendors = $this->fetchVendors();
        return response()->json($vendors);
    }
}