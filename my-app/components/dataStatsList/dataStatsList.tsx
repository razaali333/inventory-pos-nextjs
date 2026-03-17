import { Users, FileText, Package, DollarSign, ShoppingCart } from "lucide-react";

export const dataStatsList = [
  {
    id: "vendors",
    icon: <Users className="w-6 h-6 text-white" />,
    color: "#0077c5",
    hoverColor: "#e6f3ff",
    title: "VENDORS",
    subList: [
      { id: "expenses", label: "Expenses", description: "Manage expenses related to your business", link: "/expense" },
      { id: "newVendor", label: "New Vendor", description: "Enter a new Vendor to buy from.", link: "/vendor/new" },
      { id: "vendorList", label: "Vendor List", description: "View or update your vendors.", link: "/vendor/list" },
    ],
  },
  {
    id: "purchaseOrder",
    icon: <FileText className="w-6 h-6 text-white" />,
    color: "#0077c5",
    hoverColor: "#e6f3ff",
    title: "Purchase Order",
    subList: [
      { id: "purchaseReturn", label: "Purchase Return", description: "Handle purchase return on purchase invoice", link: "/purchase/return" },
      { id: "newOrder", label: "New Order", description: "Buy more stock from your vendors.", link: "/purchase/new" },
      { id: "orderList", label: "Order List", description: "View or update past Purchase Order.", link: "/purchase/list" },
    ],
  },
  {
    id: "inventory",
    icon: <Package className="w-6 h-6 text-white" />,
    color: "#0077c5",
    hoverColor: "#e6f3ff",
    title: "INVENTORY",
    subList: [
      { id: "adjustStock", label: "Adjust Stock", description: "Change how much you have in stock.", link: "/inventory/adjust" },
      { id: "newProduct", label: "New Product", description: "Add a new type of product to track.", link: "/inventory/new" },
      { id: "productList", label: "Product List", description: "View or update your products and Inventory.", link: "/inventory/list" },
    ],
  },
  {
    id: "salesOrder",
    icon: <DollarSign className="w-6 h-6 text-white" />,
    color: "#0077c5",
    hoverColor: "#e6f3ff",
    title: "Sales Order",
    subList: [
      { id: "batchPrint", label: "Batch Printing", description: "Print batch sale invoices by date & customer.", link: "/sale/batch-print" },
      { id: "saleReturn", label: "Sale Return", description: "Handle sale return on sale invoice", link: "/sale/return" },
      { id: "estimate", label: "Estimate", description: "Make estimates before sale", link: "/sale/estimate" },
      { id: "newSaleOrder", label: "New Sale Order", description: "Sell something to one of your customers.", link: "/sale/new" },
      { id: "saleOrderList", label: "Sale Order List", description: "View or update past Sales Orders.", link: "/sale/orders" },
    ],
  },
  {
    id: "customer",
    icon: <ShoppingCart className="w-6 h-6 text-white" />,
    color: "#0077c5",
    hoverColor: "#e6f3ff",
    title: "CUSTOMER",
    subList: [
      { id: "customerType", label: "Customer Type", description: "Manage Customers Types", link: "/customer/type" },
      { id: "groups", label: "Groups", description: "Manage Customers in groups.", link: "/customer/group" },
      { id: "newCustomer", label: "New Customer", description: "Add a new Customer to your list.", link: "/customer/new" },
      { id: "customerList", label: "Customer List", description: "View or update your Customer list.", link: "/customer/list" },
    ],
  },
];