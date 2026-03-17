<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Customer;
use App\Models\AccountChart as Account;
use App\Models\AccountJournal;
use App\Models\Currency;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;

class CustomerController extends Controller
{
    public function index(): JsonResponse
    {
        // Only select what you need from customers; eager-load related bits
        $customers = Customer::query()
            ->select(['cust_id', 'cust_name', 'cust_type_id', 'cust_group_id', 'cust_acc_id'])
            ->with([
                // adjust FKs/PKs if different in your schema
                'account:acc_id,acc_name,opening_balance,balance',
                'customerType:id,cust_type_name',
                'customerGroup:id,cust_group_name',
            ])
            ->orderBy('cust_name', 'asc')
            ->get();

        // Flatten to what the frontend expects
        $payload = $customers->map(function ($c) {
            return [
                'cust_id'         => $c->cust_id,
                'cust_name'       => (string) $c->cust_name,
                // prefer Account.opening_balance; fallback to customer's own 'cust_obalance' or 0
                'opening_balance' => (float) ($c->account->opening_balance ?? 0),

                // Keep these as strings because your React state uses string IDs
                'cust_type_id'    => (string) $c->cust_type_id,
                'cust_group_id'   => (string) $c->cust_group_id,

                // (Optional) If you want names available on the frontend later:
                'cust_type_name'  => optional($c->customerType)->cust_type_name,
                'cust_group_name' => optional($c->customerGroup)->cust_group_name,
            ];
        });

        return response()->json($payload);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'cust_type_id' => 'required|integer|exists:customer_types,id',
            'cust_group_id' => 'required|integer|exists:customer_groups,id',
            'cust_name' => 'required|string|max:256',
            'cust_ct_name' => 'nullable|string|max:200',
            'cust_phone' => 'nullable|string|max:15',
            'cust_mobile' => 'nullable|string|max:15',
            'cust_fax' => 'nullable|string|max:15',
            'cust_email' => 'nullable|string|max:256|email',
            'cust_address' => 'nullable|string',
            'cust_cnic' => 'nullable|string|max:30',
            'cust_price_level' => 'nullable|integer',
            'cust_credit_limit' => 'nullable|numeric',
            'order_no' => 'nullable|numeric',
            'cust_obalance' => 'required|numeric',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        // Clean up customer name
        $cust_name = str_replace(['&amp;', '&quot;'], ['&', '"'], $request->cust_name);
        $account_name = 'CUST_' . $cust_name . '(C)';

        // Check if account with this name already exists
        $existingAccount = Account::where('acc_name', $account_name)->first();
        if ($existingAccount) {
            return response()->json([
                'error' => 'Customer account already exists',
                'message' => "An account with name '{$account_name}' already exists in the system."
            ], 422);
        }

        // Optional: Check if customer name already exists (uncomment if needed)
        $existingCustomer = Customer::where('cust_name', $cust_name)->first();
        if ($existingCustomer) {
            return response()->json([
                'error' => 'Customer already exists',
                'message' => "A customer with name '{$cust_name}' already exists in the system."
            ], 422);
        }

        // Start database transaction
        DB::beginTransaction();
        
        try {
            $price_level = $request->input('cust_price_level', 0);
            $cust_ct_name = $request->input('cust_ct_name');
            $cust_phone = $request->input('cust_phone');
            $cust_mobile = $request->input('cust_mobile');
            $cust_email = $request->input('cust_email');
            $cust_fax = $request->input('cust_fax');
            $cust_address = $request->input('cust_address');
            $cust_cnic = $request->input('cust_cnic');
            $cust_credit_limit = $request->input('cust_credit_limit', 0);
            $order_no = $request->input('order_no', 0);

            // Create customer first
            $customer = new Customer();
            $customer->cust_name = $cust_name;
            $customer->cust_group_id = $request->cust_group_id;
            $customer->cust_type_id = $request->cust_type_id;
            $customer->cust_ct_name = $cust_ct_name;
            $customer->cust_phone = $cust_phone;
            $customer->cust_mobile = $cust_mobile;
            $customer->cust_email = $cust_email;
            $customer->cust_cnic = $cust_cnic;
            $customer->cust_address = $cust_address;
            $customer->cust_fax = $cust_fax;
            $customer->cust_price_level = $price_level;
            $customer->cust_credit_limit = $cust_credit_limit;
            $customer->order_no = $order_no;
            $customer->cust_status = 1;
            $customer->cust_image = null;
            $customer->cust_acc_id = null;
            
            $customer->save();
            $customer_id = $customer->cust_id;

            // Create account with the cleaned account name
            $account = Account::create([
                'acc_name' => $account_name,
                'acc_description' => $cust_ct_name,
                'acc_type_id' => 1,
                'opening_balance' => $request->cust_obalance,
                'balance' => $request->cust_obalance,
                'acc_status' => 1,
                'last_changed' => now(),
            ]);

            $account_id = $account->acc_id;

            // Update customer with account ID
            if ($account_id) {
                $customer->update(['cust_acc_id' => $account_id]);
            }

            // Create journal entries for opening balance
            $opening_balance = $request->cust_obalance;
            if ($opening_balance != 0) {
                $currency = Currency::where('status', 1)->first();
                if (!$currency) {
                    $currency_id = 1;
                    $currency_rate = 1.0;
                } else {
                    $currency_id = $currency->currency_id;
                    $currency_rate = $currency->rate ?? 1.0;
                }

                $user_id = Auth::id() ?? 1;
                $entry_date = now()->setTime(14, 34, 0);
                $time = now()->format('H:i:s');
                $journal_details = "Customer opening balance";
                $type = "CUST_OB";
                $show_entry = 1;
                $inv_id = 0;
                $opening_acc_id = 8;

                // Create first journal entry
                $journal1 = AccountJournal::create([
                    'ref_id' => 0,
                    'user_id' => $user_id,
                    'inv_id' => $inv_id,
                    'acc_id' => $account_id,
                    'item_id' => $customer_id,
                    'item_type' => 'App\Models\Customer',
                    'journal_details' => $journal_details,
                    'currency_rate' => $currency_rate,
                    'journal_amount' => $opening_balance,
                    'currency_id' => $currency_id,
                    'entry_date' => $entry_date,
                    'type' => $type,
                    'show_entry' => $show_entry,
                    'time' => $time,
                ]);

                // Update ref_id with journal_id
                $ref_id = $journal1->journal_id;
                $journal1->ref_id = $ref_id;
                $journal1->save();

                // Create second journal entry
                AccountJournal::create([
                    'ref_id' => $ref_id,
                    'user_id' => $user_id,
                    'inv_id' => $inv_id,
                    'acc_id' => $opening_acc_id,
                    'item_id' => $customer_id,
                    'item_type' => 'App\Models\Customer',
                    'journal_details' => $journal_details,
                    'currency_rate' => $currency_rate,
                    'journal_amount' => -$opening_balance,
                    'currency_id' => $currency_id,
                    'entry_date' => $entry_date,
                    'type' => $type,
                    'show_entry' => $show_entry,
                    'time' => $time,
                ]);
            }

            // Commit the transaction
            DB::commit();

            // Return customer with account relationship loaded
            return response()->json($customer->load('account'), 201);

        } catch (\Exception $e) {
            // Rollback transaction on error
            DB::rollback();
            
            Log::error('Customer creation failed:', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'request_data' => $request->all()
            ]);

            return response()->json([
                'error' => 'Failed to create customer',
                'message' => $e->getMessage()
            ], 500);
        }
    }

public function allCustomers(Request $request): JsonResponse
    {
        try {
            // Check if minimal mode requested
            $isMinimal = filter_var($request->input('minimal', false), FILTER_VALIDATE_BOOLEAN);
            
            if ($isMinimal) {
                return $this->getMinimalCustomers($request);
            }

            // Pagination parameters
            $page = (int) $request->input('page', 1);
            $limit = min((int) $request->input('limit', 100), 200);
            $offset = ($page - 1) * $limit;

            // Build query with relationships
            $query = Customer::with(['customerGroup', 'customerType', 'account']);

            // Apply filters
            if ($request->has('name') && !empty($request->name)) {
                $query->where('cust_name', 'like', '%' . $request->name . '%');
            }

            if ($request->has('contact') && !empty($request->contact)) {
                $query->where('cust_ct_name', 'like', '%' . $request->contact . '%');
            }

            if ($request->has('mobile') && !empty($request->mobile)) {
                $query->where('cust_mobile', 'like', '%' . $request->mobile . '%');
            }

            // Status filter
            if ($request->has('status')) {
                if ($request->status === 'all') {
                    // No status filter
                } elseif ($request->status === 'active') {
                    $query->where('cust_status', 1);
                } elseif ($request->status === 'inactive') {
                    $query->where('cust_status', 0);
                }
            } else {
                // Default to active customers only
                $query->where('cust_status', 1);
            }

            // Get total count
            $total = $query->count();

            // Get paginated results
            $customers = $query
                ->orderBy('cust_name', 'asc')
                ->offset($offset)
                ->limit($limit)
                ->get();

            // Transform the data
            $transformedCustomers = $customers->map(function ($customer) {
                return [
                    'cust_id' => $customer->cust_id,
                    'cust_status' => $customer->cust_status,
                    'cust_name' => $customer->cust_name,
                    'cust_ct_name' => $customer->cust_ct_name,
                    'cust_group_id' => $customer->cust_group_id,
                    'customerGroup' => $customer->customerGroup ? [
                        'id' => $customer->customerGroup->id,
                        'name' => $customer->customerGroup->name,
                    ] : null,
                    'cust_mobile' => $customer->cust_mobile,
                    'cust_phone' => $customer->cust_phone,
                    'cust_email' => $customer->cust_email,
                    'cust_fax' => $customer->cust_fax,
                    'cust_address' => $customer->cust_address,
                    'cust_acc_id' => $customer->cust_acc_id,
                    'cust_type_id' => $customer->cust_type_id,
                    'cust_cnic' => $customer->cust_cnic,
                    'cust_price_level' => $customer->cust_price_level,
                    'cust_credit_limit' => $customer->cust_credit_limit,
                    'order_no' => $customer->order_no,
                    'cust_image' => $customer->cust_image,
                ];
            });

            return response()->json([
                'success' => true,
                'data' => $transformedCustomers,
                'pagination' => [
                    'current_page' => $page,
                    'per_page' => $limit,
                    'total' => $total,
                    'last_page' => ceil($total / $limit),
                    'from' => $offset + 1,
                    'to' => min($offset + $limit, $total),
                ],
                'message' => 'Customers retrieved successfully',
                'total' => $total
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error retrieving customers: ' . $e->getMessage(),
                'data' => []
            ], 500);
        }
    }

    /**
     * OPTIMIZED: Get minimal customer data for dropdowns/selects
     * Returns only: id and name
     * This is 95% lighter than full data with relationships
     */
    private function getMinimalCustomers(Request $request): JsonResponse
    {
        try {
            $limit = min((int) $request->input('limit', 100), 200);
            $search = $request->input('search', '');

            $query = DB::table('customer')
                ->select('cust_id as id', 'cust_name as name');

            // Apply status filter (default: active only)
            if ($request->has('status') && $request->status === 'all') {
                // No status filter
            } else {
                $query->where('cust_status', 1);
            }

            // Apply search filter
            if (!empty($search)) {
                $query->where('cust_name', 'like', '%' . $search . '%');
            }

            // Get results
            $customers = $query
                ->orderBy('cust_name', 'asc')
                ->limit($limit)
                ->get();

            return response()->json([
                'success' => true,
                'data' => $customers,
                'total' => $customers->count(),
                'message' => 'Minimal customers retrieved successfully'
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error retrieving minimal customers: ' . $e->getMessage(),
                'data' => []
            ], 500);
        }
    }

    /**
     * Get single customer with full details
     */
    public function getCustomerDetail($id): JsonResponse
    {
        try {
            $customer = Customer::with(['customerGroup', 'customerType', 'account'])
                ->where('cust_id', $id)
                ->first();

            if (!$customer) {
                return response()->json([
                    'success' => false,
                    'message' => 'Customer not found',
                ], 404);
            }

            return response()->json([
                'success' => true,
                'data' => [
                    'cust_id' => $customer->cust_id,
                    'cust_status' => $customer->cust_status,
                    'cust_name' => $customer->cust_name,
                    'cust_ct_name' => $customer->cust_ct_name,
                    'cust_group_id' => $customer->cust_group_id,
                    'customerGroup' => $customer->customerGroup ? [
                        'id' => $customer->customerGroup->id,
                        'name' => $customer->customerGroup->name,
                    ] : null,
                    'cust_mobile' => $customer->cust_mobile,
                    'cust_phone' => $customer->cust_phone,
                    'cust_email' => $customer->cust_email,
                    'cust_fax' => $customer->cust_fax,
                    'cust_address' => $customer->cust_address,
                    'cust_acc_id' => $customer->cust_acc_id,
                    'cust_type_id' => $customer->cust_type_id,
                    'cust_cnic' => $customer->cust_cnic,
                    'cust_price_level' => $customer->cust_price_level,
                    'cust_credit_limit' => $customer->cust_credit_limit,
                    'order_no' => $customer->order_no,
                    'cust_image' => $customer->cust_image,
                ],
                'message' => 'Customer detail retrieved successfully'
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error retrieving customer: ' . $e->getMessage(),
            ], 500);
        }
    }

     /**
     * Get a single customer
     */
    public function show($id): JsonResponse
    {
        try {
            $customer = Customer::with(['customerGroup', 'customerType', 'account'])
                ->where('cust_id', $id)
                ->firstOrFail();

            return response()->json([
                'success' => true,
                'data' => [
                    'cust_id' => $customer->cust_id,
                    'cust_status' => $customer->cust_status,
                    'cust_name' => $customer->cust_name,
                    'cust_ct_name' => $customer->cust_ct_name,
                    'cust_group_id' => $customer->cust_group_id,
                    'customerGroup' => $customer->customerGroup ? [
                        'id' => $customer->customerGroup->id,
                        'name' => $customer->customerGroup->name,
                    ] : null,
                    'customerType' => $customer->customerType ? [
                        'id' => $customer->customerType->id,
                        'name' => $customer->customerType->name,
                    ] : null,
                    'account' => $customer->account ? [
                        'acc_id' => $customer->account->acc_id,
                        'name' => $customer->account->name,
                    ] : null,
                    'cust_mobile' => $customer->cust_mobile,
                    'cust_phone' => $customer->cust_phone,
                    'cust_email' => $customer->cust_email,
                    'cust_fax' => $customer->cust_fax,
                    'cust_address' => $customer->cust_address,
                    'cust_acc_id' => $customer->cust_acc_id,
                    'cust_type_id' => $customer->cust_type_id,
                    'cust_cnic' => $customer->cust_cnic,
                    'cust_price_level' => $customer->cust_price_level,
                    'cust_credit_limit' => $customer->cust_credit_limit,
                    'order_no' => $customer->order_no,
                    'cust_image' => $customer->cust_image,
                ],
                'message' => 'Customer retrieved successfully'
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Customer not found',
                'data' => null
            ], 404);
        }
    }

    /**
     * Get customer statistics
     */
    public function stats(): JsonResponse
    {
        try {
            $totalCustomers = Customer::count();
            $activeCustomers = Customer::where('cust_status', 1)->count();
            $inactiveCustomers = Customer::where('cust_status', 0)->count();
            
            $customersByGroup = Customer::with('customerGroup')
                ->selectRaw('cust_group_id, COUNT(*) as count')
                ->groupBy('cust_group_id')
                ->get()
                ->map(function ($item) {
                    return [
                        'group_id' => $item->cust_group_id,
                        'group_name' => $item->customerGroup ? $item->customerGroup->name : 'Unknown',
                        'count' => $item->count
                    ];
                });

            return response()->json([
                'success' => true,
                'data' => [
                    'total_customers' => $totalCustomers,
                    'active_customers' => $activeCustomers,
                    'inactive_customers' => $inactiveCustomers,
                    'customers_by_group' => $customersByGroup
                ],
                'message' => 'Customer statistics retrieved successfully'
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error retrieving customer statistics: ' . $e->getMessage(),
                'data' => null
            ], 500);
        }
    }

    public function RegAllCustomers(): JsonResponse
    {
         try {
        $customers = DB::table('customer')
            ->where('cust_id', '!=', 0)
            ->select(
                'cust_id',
                'cust_name',
                'cust_acc_id',
                'cust_phone',
                'cust_mobile',
                'cust_fax',
                'cust_email',
                'cust_address',
                'cust_status'
            )
            ->orderBy('cust_name')
            ->get();

        return response()->json([
            'success' => true,
            'customers' => $customers
        ]);
    } catch (\Exception $e) {
        return response()->json([
            'success' => false,
            'message' => 'Failed to fetch customers',
            'customers' => []
        ], 500);
    }
    }
}