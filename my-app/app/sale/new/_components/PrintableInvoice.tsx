"use client";

import * as React from "react";

const DottedSummaryRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between items-end">
    <span className="font-bold">{label}</span>
    <span className="flex-1 border-b border-dotted border-black mx-2 mb-1"></span>
    <span className="text-right">{value}</span>
  </div>
);

type PrintableInvoiceItem = {
  id: string;
  name: string;
  quantity: number;
  uom: string;
  unitPrice: number;
  discount: number;
  netPrice: number;
  subTotal: number;
};

type PrintableInvoiceData = {
  company: {
    name: string;
    address1: string;
    address2: string;
    address3: string;
    mob1: string;
    mob2: string;
  };
  customer: {
    name: string;
    mob: string;
    address: string;
  };
  invoice: {
    region: string;
    number: string;
    salesRep: string;
    date: string;
  };
  items: PrintableInvoiceItem[];
  totals: {
    totalQuantities: number;
    subTotal: number;
    invoiceDiscount: number;
    netTotal: number;
    paidAmount: number;
  };
};

export const PrintableInvoice = React.forwardRef<HTMLDivElement, { invoiceData: PrintableInvoiceData | null | undefined }>(
  ({ invoiceData }, ref) => {
    const defaultInvoiceData: PrintableInvoiceData = {
      company: {
        name: "GREEN PHARMACY & SURGICAL",
        address1: "Main Bazar Thana Road Near",
        address2: 'Category "D" Hospital Wari,',
        address3: "Distt: Dir Upper",
        mob1: "Faheem 03108839388",
        mob2: "Taj Ali 03028825984",
      },
      customer: { name: "N/A", mob: "N/A", address: "N/A" },
      invoice: { region: "N/A", number: "N/A", salesRep: "N/A", date: "" },
      items: [],
      totals: {
        totalQuantities: 0,
        subTotal: 0,
        invoiceDiscount: 0,
        netTotal: 0,
        paidAmount: 0,
      },
    };
    const data = invoiceData || defaultInvoiceData;

    const [printedAt, setPrintedAt] = React.useState<string>("");
    React.useEffect(() => {
      setPrintedAt(
        new Intl.DateTimeFormat("en-GB", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }).format(new Date())
      );
    }, []);

    return (
      <div ref={ref} className="p-6 font-mono text-xs bg-white text-black">
        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-1">
            <h1 className="font-bold text-base uppercase">{data.company.name}</h1>
            <p>{data.company.address1}</p>
            <p>{data.company.address2}</p>
            <p>{data.company.address3}</p>
            <p><span className="font-bold">Mob:</span> {data.company.mob1}</p>
            <p><span className="font-bold">Mob2:</span> {data.company.mob2}</p>
          </div>
          <div className="col-span-1 pt-5">
            <p><span className="font-bold">Bill To</span> {data.customer.name}</p>
            <p><span className="font-bold">Mob:</span> {data.customer.mob}</p>
            <p><span className="font-bold">Address:</span> {data.customer.address}</p>
            <br />
            <p>
              <span className="font-bold">Invoice Date:</span>{" "}
              <span suppressHydrationWarning>{data.invoice.date}</span>
            </p>
            <p>
              <span className="font-bold">Printed Date:</span>{" "}
              <span suppressHydrationWarning>{printedAt}</span>
            </p>
          </div>
          <div className="col-span-1 text-left">
            <h2 className="font-bold text-lg text-right">S-INVOICE</h2>
            <p><span className="font-bold">Region:</span> {data.invoice.region}</p>
            <p><span className="font-bold">Invoice#:</span> {data.invoice.number}</p>
            <p><span className="font-bold">Sales Rep:</span> {data.invoice.salesRep}</p>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex font-bold border-y-2 border-dotted border-black py-1">
            <div className="w-[5%]">No</div>
            <div className="w-[35%]">Item Name</div>
            <div className="w-[8%] text-center">Qty</div>
            <div className="w-[8%] text-center">UOM</div>
            <div className="w-[11%] text-right">Rate</div>
            <div className="w-[8%] text-right">Disc</div>
            <div className="w-[11%] text-right">Net</div>
            <div className="w-[14%] text-right">Amount</div>
          </div>

          {data.items.length > 0 ? (
            data.items.map((item, index) => (
              <div key={item.id} className="flex border-b border-dotted border-black py-1">
                <div className="w-[5%]">{index + 1}</div>
                <div className="w-[35%] uppercase">{item.name}</div>
                <div className="w-[8%] text-center">{item.quantity}</div>
                <div className="w-[8%] text-center">{item.uom}</div>
                <div className="w-[11%] text-right">{item.unitPrice.toFixed(2)}</div>
                <div className="w-[8%] text-right">{item.discount > 0 ? `${item.discount.toFixed(0)}%` : "0%"}</div>
                <div className="w-[11%] text-right">{item.netPrice.toFixed(2)}</div>
                <div className="w-[14%] text-right">{item.subTotal.toFixed(2)}</div>
              </div>
            ))
          ) : (
            <div className="flex border-b border-dotted border-black py-1">
              <div className="w-full text-center">No items added</div>
            </div>
          )}
        </div>

        <div className="flex border-b-2 border-dotted border-black font-bold mt-1">
          <div className="w-[40%] pl-1">Total:</div>
          <div className="w-[8%] text-center">{data.totals.totalQuantities}</div>
          <div className="flex-1"></div>
          <div className="w-[14%] text-right">{data.totals.subTotal.toFixed(2)}</div>
        </div>

        <div className="flex justify-end mt-2">
          <div className="w-48">
            <DottedSummaryRow label="Disc:" value={`${data.totals.invoiceDiscount.toFixed(2)} Rs.`} />
            <DottedSummaryRow label="Total:" value={`${data.totals.netTotal.toFixed(2)} Rs.`} />
            <DottedSummaryRow label="Paid:" value={`${data.totals.paidAmount.toFixed(2)} Rs.`} />
          </div>
        </div>
      </div>
    );
  }
);

PrintableInvoice.displayName = "PrintableInvoice";
