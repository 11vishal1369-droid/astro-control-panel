import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import ExportButtons from "@/components/ExportButtons";
import { resolveRangeParams } from "@/lib/filters";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MagnifyingGlass, Info, Truck } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const PAGE_SIZE = 25;
const inr = new Intl.NumberFormat("en-IN");

const DELIVERY = ["Ordered", "Out for Delivery", "Delivered", "Cancelled", "Returned"];
const DELIVERY_COLOR = {
  "Ordered":          "text-slate-300 border-slate-500/40 bg-slate-500/10",
  "Out for Delivery": "text-amber-300 border-amber-500/40 bg-amber-500/10",
  "Delivered":        "text-emerald-300 border-emerald-500/40 bg-emerald-500/10",
  "Cancelled":        "text-rose-300  border-rose-500/40  bg-rose-500/10",
  "Returned":         "text-orange-300 border-orange-500/40 bg-orange-500/10",
};

const OrdersTab = () => {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [customerKind, setCustomerKind]   = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [deliveryStatus, setDeliveryStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [details, setDetails] = useState(null);

  useEffect(() => { setPage(1); }, [filter, customerKind, paymentStatus, deliveryStatus, search]);
  useEffect(() => {
    const params = {
      ...resolveRangeParams(filter),
      delivery_status: deliveryStatus !== "all" ? deliveryStatus : undefined,
      customer_kind: customerKind !== "all" ? customerKind : undefined,
      payment_status: paymentStatus !== "all" ? paymentStatus : undefined,
      page, page_size: PAGE_SIZE,
    };
    if (search) params.search = search;
    const t = setTimeout(() => {
      axios.get(`${API}/shop/orders`, { params })
        .then((r) => {
          setRows(r.data.items || []);
          setTotal(r.data.total || 0);
        })
        .catch(() => toast.error("Failed to load orders"));
    }, 200);
    return () => clearTimeout(t);
  }, [filter, customerKind, paymentStatus, deliveryStatus, page, search]);

  const changeStatus = async (row, next) => {
    const snap = rows;
    setRows((r) => r.map((x) => x.id === row.id ? { ...x, delivery_status: next } : x));
    try {
      await axios.patch(`${API}/shop/orders/${row.id}/delivery-status`, { delivery_status: next });
      toast.success(`Order ${row.order_id} → ${next} — reflected in the ${row.customer_kind === "guruji" ? "Guruji" : "User"} app`);
    } catch {
      setRows(snap);
      toast.error("Status update failed");
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const buildExportRows = async () => {
    const params = {
      ...resolveRangeParams(filter),
      delivery_status: deliveryStatus !== "all" ? deliveryStatus : undefined,
      customer_kind: customerKind !== "all" ? customerKind : undefined,
      payment_status: paymentStatus !== "all" ? paymentStatus : undefined,
      page: 1, page_size: 1000,
    };
    if (search) params.search = search;
    const r = await axios.get(`${API}/shop/orders`, { params });
    return (r.data.items || []).map((o) => ({
      "Order ID": o.order_id || o.orderId || o.id,
      "Customer": o.customer_name || o.customerName || "",
      "Customer Type": (o.customer_kind || o.customerKind) === "guruji" ? "Guruji" : "User",
      "Phone": o.customer_phone || o.customerPhone || "",
      "Product": o.product_name || o.productName || "",
      "Product ID": o.product_id || o.productId || "",
      "Quantity": o.quantity ?? "",
      "Total (INR)": o.total_amount ?? o.totalAmount ?? "",
      "Payment": o.payment_status || o.paymentStatus || "",
      "Delivery": o.delivery_status || o.deliveryStatus || "",
      "Address": o.delivery_address || o.deliveryAddress || "",
      "Ordered At": (() => { try { return format(new Date(o.ordered_at || o.orderedAt || o.createdAt), "yyyy-MM-dd HH:mm"); } catch { return ""; } })(),
    }));
  };

  return (
    <div className="space-y-4" data-testid="orders-tab">
      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between flex-wrap">
        <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-secondary/60 w-full md:w-96">
          <MagnifyingGlass size={16} className="text-muted-foreground" />
          <input
            data-testid="orders-search"
            placeholder="Search by customer name, phone, order ID or product…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={customerKind} onValueChange={setCustomerKind}>
            <SelectTrigger className="h-10 w-40 border-border bg-secondary/60"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Customers</SelectItem>
              <SelectItem value="user">Users only</SelectItem>
              <SelectItem value="guruji">Gurujis only</SelectItem>
            </SelectContent>
          </Select>
          <Select value={paymentStatus} onValueChange={setPaymentStatus}>
            <SelectTrigger className="h-10 w-40 border-border bg-secondary/60"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Payments</SelectItem>
              <SelectItem value="Paid">Paid</SelectItem>
              <SelectItem value="Cash on Delivery">Cash on Delivery</SelectItem>
            </SelectContent>
          </Select>
          <Select value={deliveryStatus} onValueChange={setDeliveryStatus}>
            <SelectTrigger className="h-10 w-44 border-border bg-secondary/60"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Delivery</SelectItem>
              {DELIVERY.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
          <ExportButtons getRows={buildExportRows} filenameBase="shop-orders" sheetName="Orders" testIdPrefix="orders-export" />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {rows.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No orders found.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium">Order ID</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium text-right">Amount</th>
                  <th className="px-4 py-3 font-medium">Payment</th>
                  <th className="px-4 py-3 font-medium">Delivery</th>
                  <th className="px-4 py-3 font-medium">Ordered</th>
                  <th className="px-4 py-3 font-medium text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((o) => (
                  <tr key={o.id} data-testid={`order-row-${o.id}`} className="hover:bg-secondary/40">
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{o.order_id}</td>
                    <td className="px-4 py-3">
                      <div>{o.customer_name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        <span className={"inline-block mr-1 text-[9px] uppercase tracking-widest px-1.5 py-0.5 rounded border " + (o.customer_kind === "guruji" ? "text-primary border-primary/40 bg-primary/10" : "text-muted-foreground border-border bg-secondary")}>{o.customer_kind}</span>
                        {o.customer_phone}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <img src={o.product_image} alt="" className="h-8 w-8 rounded object-cover border border-border bg-secondary" />
                        <div>
                          <div>{o.product_name}</div>
                          <div className="text-[11px] text-muted-foreground font-mono">{o.product_id} • qty {o.quantity}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">₹ {inr.format(o.total_amount)}</td>
                    <td className="px-4 py-3">
                      <span className={"text-[10px] uppercase tracking-widest px-2 py-1 rounded border " + (o.payment_status === "Paid" ? "text-emerald-400 border-emerald-500/40 bg-emerald-500/10" : "text-amber-400 border-amber-500/40 bg-amber-500/10")}>{o.payment_status}</span>
                    </td>
                    <td className="px-4 py-3">
                      <Select value={o.delivery_status} onValueChange={(v) => changeStatus(o, v)}>
                        <SelectTrigger
                          className={"h-8 w-44 text-xs " + (DELIVERY_COLOR[o.delivery_status] || "border-border bg-secondary/60")}
                          data-testid={`order-delivery-${o.id}`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {DELIVERY.map((s) => <SelectItem key={s} value={s} data-testid={`order-delivery-opt-${s.replace(/\s+/g, "-").toLowerCase()}`}>{s}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{format(new Date(o.ordered_at), "d MMM, HH:mm")}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => setDetails(o)} data-testid={`order-info-${o.id}`} className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-primary/40 text-xs">
                        <Info size={12} /> More Info
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="text-xs text-muted-foreground">{total} orders • Page {page} of {totalPages}</div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="border-border">Prev</Button>
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="border-border">Next</Button>
        </div>
      </div>

      <Dialog open={!!details} onOpenChange={(v) => !v && setDetails(null)}>
        <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto" data-testid="order-details-dialog">
          {details && (
            <>
              <DialogTitle className="text-base">Order {details.order_id}</DialogTitle>
              <DialogDescription>Full order details and tracking history.</DialogDescription>
              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-3 rounded-md border border-border bg-secondary/40 p-3">
                  <img src={details.product_image} alt="" className="h-14 w-14 rounded object-cover border border-border" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium">{details.product_name}</div>
                    <div className="text-xs text-muted-foreground font-mono">{details.product_id}</div>
                    <div className="text-xs text-muted-foreground">Quantity: {details.quantity} {details.size ? `• Size: ${details.size}` : ""}</div>
                  </div>
                  <div className="text-right"><div className="tabular-nums">₹ {inr.format(details.total_amount)}</div><div className="text-[11px] text-muted-foreground">₹{inr.format(details.unit_price)} × {details.quantity}</div></div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Field k="Customer" v={`${details.customer_name} (${details.customer_kind})`} />
                  <Field k="Phone" v={details.customer_phone} />
                  <Field k="Payment Method" v={details.payment_status === "Paid" ? "Online" : "Cash on Delivery"} />
                  <Field k="Payment Status" v={details.payment_status} />
                  <Field k="Delivery Address" v={details.delivery_address} full />
                  <Field k="Ordered At" v={format(new Date(details.ordered_at), "d MMM yyyy, HH:mm")} />
                </div>

                <div className="rounded-md border border-border bg-secondary/40 p-3">
                  <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1"><Truck size={12} /> Tracking History</div>
                  <ol className="relative border-l border-border ml-2 pl-4 space-y-2">
                    {(details.tracking_history || []).map((h, i) => (
                      <li key={i} className="relative">
                        <span className={"absolute -left-[19px] top-1 h-3 w-3 rounded-full border " + (i === details.tracking_history.length - 1 ? "bg-primary border-primary" : "bg-secondary border-border")} />
                        <div className="text-sm">{h.status}</div>
                        <div className="text-[11px] text-muted-foreground">{format(new Date(h.at), "d MMM yyyy, HH:mm")}</div>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

const Field = ({ k, v, full }) => (
  <div className={"border border-border rounded p-2 bg-secondary/40 " + (full ? "col-span-2" : "")}>
    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{k}</div>
    <div className="text-sm break-words">{v}</div>
  </div>
);

export default OrdersTab;
