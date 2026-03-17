<?php
use App\Http\Controllers\Api\ExpenseController;
use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\AccountRegisterController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\SiteUserController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\CustomerGroupController;
use App\Http\Controllers\Api\ProductCategoryController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ProductTypeController;
use App\Http\Controllers\Api\TypeController;
use Illuminate\Container\Attributes\Auth;
use App\Http\Controllers\Api\UnitsController;
use App\Http\Controllers\Api\Reports\AccountsReportController;
use App\Http\Controllers\Api\AccountChartController;
use App\Http\Controllers\Api\AccountTypeController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\SalesRepController;
use App\Http\Controllers\Api\SOInvoicetController;
use App\Http\Controllers\Api\VendorController;
use App\Http\Controllers\Api\PurchaseOrderController;
use App\Http\Controllers\Api\StockAdjustmentController;
use App\Http\Controllers\Api\PosInvoiceController;

use App\Http\Controllers\Api\AccountJournalController;
use App\Http\Controllers\Api\AccountPayableController;
use App\Http\Controllers\Api\AccountReceivableController;
use App\Http\Controllers\Api\CategoryWiseSummaryController;
use App\Http\Controllers\Api\DailyRepCollectionController;
use App\Http\Controllers\Api\DailySaleSummaryController;
use App\Http\Controllers\Api\ExpenseReportController;
use App\Http\Controllers\Api\InventorySummaryReportController;
use App\Http\Controllers\Api\InventoryValuationReportController;
use App\Http\Controllers\Api\ItemListReportController;
use App\Http\Controllers\Api\LowStockReportController;
use App\Http\Controllers\Api\ProfitAndLossController;
use App\Http\Controllers\Api\PurchaseDetailReportController;
use App\Http\Controllers\Api\PurchaseOrderSummaryController;
use App\Http\Controllers\Api\PurchaseReturnOrderController;
use App\Http\Controllers\Api\PurchaseReturnReportController;
use App\Http\Controllers\Api\PurchaseSummaryReportController;
use App\Http\Controllers\Api\RegisterPaymentController;
use App\Http\Controllers\Api\SaleByItemDetailController;
use App\Http\Controllers\Api\SaleReturnReportController;
use App\Http\Controllers\Api\SalesByRepController;
use App\Http\Controllers\Api\SalesReportController;
use App\Http\Controllers\Api\TrialBalanceController;
use App\Http\Controllers\Api\VendorListReportController;
use App\Http\Controllers\Api\VendorPaymentSummaryController;
use App\Http\Controllers\Api\VendorStatementController;
use App\Http\Controllers\Api\WarehouseController;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::apiResource('site-users', SiteUserController::class);

Route::get('/settings/{group}', [SettingController::class, 'showGroup']);
Route::put('/settings/{group}', [SettingController::class, 'updateGroup']);

Route::post('login', [AuthController::class, 'login']);
Route::middleware('auth.token')->group(function () {
    Route::get('me', [AuthController::class, 'me']);
    Route::post('logout', [AuthController::class, 'logout']);
});

Route::apiResource('customer-groups', CustomerGroupController::class)->only(['index', 'store', 'update', 'destroy']);
Route::apiResource('types', TypeController::class)->only(['index', 'store', 'update', 'destroy']);
Route::post('/customers', [CustomerController::class, 'store']);
Route::get('/customer-types', [TypeController::class, 'index']);
Route::get('/customer-groups', [CustomerGroupController::class, 'index']);
Route::get('/customers', [CustomerController::class, 'index']);
Route::prefix('customers')->group(function () {
    Route::get('/allCustomers', [CustomerController::class, 'allCustomers']);
    Route::get('/stats', [CustomerController::class, 'stats']);
    Route::get('/{id}', [CustomerController::class, 'show']);
});

Route::get('/account/allCustomers', [CustomerController::class, 'RegAllCustomers']);


Route::prefix('products')->group(function () {
    Route::get('/allProducts', [ProductController::class, 'allProducts']);
    Route::get('/search', [ProductController::class, 'searchProducts']);
    Route::get('/{id}', [ProductController::class, 'getProductById']);
});

Route::get('/product-categories', [ProductCategoryController::class, 'index']);
Route::get('/product-types', [ProductTypeController::class, 'index']);

Route::post('/units', [UnitsController::class, 'store'])->name('units.store');
Route::put('/units/{id}', [UnitsController::class, 'update'])->name('units.update');
Route::delete('/units/{id}', [UnitsController::class, 'destroy'])->name('units.destroy');
Route::get('/get-units', [UnitsController::class, 'index'])->name('units.index');

Route::post('/products', [ProductController::class, 'store'])->name('products.store');
Route::get('/products', [ProductController::class, 'index']);
Route::get('/items/allItems', [ProductController::class, 'invoice_items']);
Route::get('/items/reportItems', [ProductController::class, 'reportItems']);
Route::get('/products/{id}', [ProductController::class, 'show']);
Route::get('/items/search', [ProductController::class, 'search']);
Route::get('/items/{id}',   [ProductController::class, 'show_by_id']);
Route::get('/items/{id}/units', [ProductController::class, 'units']);

//Warehouse Routes
 Route::get('/warehouses', [WarehouseController::class, 'index']);


Route::post('/expenses', [AccountController::class, 'saveUpdateAccount'])->name('expenses.store');     
Route::get('/all-expenses', [AccountController::class, 'getAllExpenses']);
Route::get('account-register', [AccountRegisterController::class, 'index'])->name('account-register.index');

Route::get('/account/account-register', [AccountRegisterController::class, 'getRegister']);
Route::post('expenses', [ExpenseController::class, 'store'])
    ->name('expenses.store');    

Route::get('/account-types', [AccountTypeController::class, 'index']);    
Route::get('/accounts', [AccountChartController::class, 'index']);
Route::get('/account-charts', [AccountChartController::class, 'index']); // Add this line

Route::post('/accounts/saveupdate', [AccountChartController::class, 'saveOrUpdate']);

Route::get('/salesreps/all', [SalesRepController::class, 'index']);

// Sales Invoice Routes
Route::get('/invoices/count', [SOInvoicetController::class, 'count']);
Route::post('/invoices/save', [SOInvoicetController::class, 'store']);
Route::get('/invoices/all', [SOInvoicetController::class, 'allInvoices']);
Route::get('/invoices/{id}', [SOInvoicetController::class, 'show']);
Route::get('/invoices/show/{id}', [SOInvoicetController::class, 'show']);
Route::get('/invoices/detail', [SOInvoicetController::class, 'detail']);
Route::get('/invoices/getById', [SOInvoicetController::class, 'detail']);

// Vendor routes
// Route::apiResource('vendors', VendorController::class);
Route::get('/vendors/allVendors', [VendorController::class, 'getVendors']);
Route::post('/vendors', [VendorController::class, 'store']);
// Route::get('/vendors/{id}', [VendorController::class, 'show']);
Route::put('/vendors/{id}', [VendorController::class, 'update']);

// Purchase Order routes
Route::get('/purchase_orders/count', [PurchaseOrderController::class, 'count']);
Route::post('/purchase_orders/save', [PurchaseOrderController::class, 'store']);
Route::get('/purchase_orders/all', [PurchaseOrderController::class, 'allPurchaseOrders']);
Route::get('/purchase_orders/{id}', [PurchaseOrderController::class, 'show']);
Route::get('/purchase_orders/show/{id}', [PurchaseOrderController::class, 'show']);
Route::get('/purchase_orders/detail', [PurchaseOrderController::class, 'show']);
Route::get('/purchase_orders/getById', [PurchaseOrderController::class, 'show']);

// Purchase Return Routes
Route::get('/purchase_returns/count', [PurchaseReturnOrderController::class, 'count']);
Route::get('/purchase_returns/all', [PurchaseReturnOrderController::class, 'allPurchaseReturnOrders']);
Route::get('/purchase_returns/{id}', [PurchaseReturnOrderController::class, 'show']);
// Stock adjustment routes
Route::post('/inventory/adjust-stock', [StockAdjustmentController::class, 'saveAdjustStock']);



// Sales Rep routes
Route::prefix('sales-reps')->group(function () {
    Route::get('/', [SalesRepController::class, 'index']);
    Route::post('/', [SalesRepController::class, 'store']);
    Route::get('/{id}', [SalesRepController::class, 'show']);
    Route::put('/{id}', [SalesRepController::class, 'update']);
    Route::delete('/{id}', [SalesRepController::class, 'destroy']);
    Route::post('/bulk-deactivate', [SalesRepController::class, 'bulkDeactivate']);
});


// POS Routes - Temporary: Public access for development
// TODO: Add back auth.token middleware in production
Route::post('/pos/pos-invoice', [PosInvoiceController::class, 'saveInvoice']);
Route::get('/pos/invoices', [InvoiceController::class, 'getInvoices']);
Route::get('/pos/invoices/{id}', [InvoiceController::class, 'show']);
Route::post('/pos/cleanup-drafts', [PosInvoiceController::class, 'cleanupDrafts']);

// Uncomment this for production with authentication:
// Route::middleware('auth.token')->group(function () {
//     Route::post('/pos/pos-invoice', [PosInvoiceController::class, 'saveInvoice']);
//     Route::get('/pos/invoices', [InvoiceController::class, 'getInvoices']);
//     Route::get('/pos/invoices/{id}', [InvoiceController::class, 'show']);
// });


// Add these lines
Route::get('/journal', [AccountJournalController::class, 'index']);
Route::get('/journal/grouped', [AccountJournalController::class, 'getGroupedEntries']);
Route::get('/journal/details/{refId}', [AccountJournalController::class, 'getEntryDetails']);
Route::get('/journal/summary', [AccountJournalController::class, 'getSummary']);

//Register Payment Routes
Route::post('/account/payments', [RegisterPaymentController::class, 'store']);

Route::get('/account/cash-balance', [RegisterPaymentController::class, 'getCashBalance']);
Route::get('/account/cash-bank-accounts', [RegisterPaymentController::class, 'getCashBankAccounts']);

Route::get('/account/loan-accounts', [AccountController::class, 'getLoanAccounts']);


//Reports Routs

//Balance Sheet Report
Route::post('/reports/balance-sheet', [AccountsReportController::class, 'balanceSheet'])
     ->name('api.reports.balance-sheet');

// Trial Balance Report
Route::post('/reports/trial-balance', [TrialBalanceController::class, 'getTrailBalance'])
    ->name('reports.trial-balance');     
// Profit & Loss Report
Route::post('/reports/profit-loss', [ProfitAndLossController::class, 'getProfitAndLoss'])
    ->name('reports.profit-loss');    

 // Account Receivable Report 
Route::prefix('reports')->group(function () {
    Route::post('/account-receivable', [AccountReceivableController::class, 'getAccountReceivable']);
    Route::post('/account-payable', [AccountPayableController::class, 'getAccountPayable']);
    Route::post('/expenses', [ExpenseReportController::class, 'getExpenseReport']);
    Route::post('/inventory-summary', [InventorySummaryReportController::class, 'getInventorySummaryReport']);
    Route::post('/inventory-valuation', [InventoryValuationReportController::class, 'getInventoryValuation']);
    Route::post('/low-stock', [LowStockReportController::class, 'getLowStockReport']);
    Route::post('/item-list', [ItemListReportController::class, 'getItemList']);
    Route::post('/purchase-summary', [PurchaseSummaryReportController::class, 'getPurchaseSummaryReport']);
    Route::post('/purchase-detail', [PurchaseDetailReportController::class, 'getPurchaseReport']);
    Route::post('/purchase-return', [PurchaseReturnReportController::class, 'getPurchaseReturnReport']);
    Route::post('/vendor-list', [VendorListReportController::class, 'getVendors']);
    Route::post('/vendor-payment-summary', [VendorPaymentSummaryController::class, 'getVendorPaymentSummary']);
    Route::post('/purchase-order-summary', [PurchaseOrderSummaryController::class, 'getPurchaseOrderSummary']);
    Route::post('/vendor-statement', [VendorStatementController::class, 'getVendorAging']);
    Route::post('/sales-report', [SalesReportController::class, 'getreport']);
    Route::post('/sale-return-report', [SaleReturnReportController::class, 'getSaleReturnReport']);
    Route::post('/sale-by-item-detail', [SaleByItemDetailController::class, 'getItemSaleDetail']);
    Route::post('/category-wise-summary', [CategoryWiseSummaryController::class, 'getCatWiseSummaryReport']);
    Route::post('/daily-sale-summary', [DailySaleSummaryController::class, 'getDailySaleReport']);
    Route::post('/sales-by-rep', [SalesByRepController::class, 'getRepReport']);
    Route::post('/daily-rep-collection', [DailyRepCollectionController::class, 'getDailyRepCollection']);
});    