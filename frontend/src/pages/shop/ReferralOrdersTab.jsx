import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import ExportButtons from "@/components/ExportButtons";
import { resolveRangeParams } from "@/lib/filters";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { MagnifyingGlass, Ticket } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const PAGE_SIZE = 25;
const inr = new Intl.NumberFormat("en-IN");

const DELIVERY = ["Ordered", "Out for Delivery", "Delivered", "Cancelled", "Returned"];
const COLOR = {
  "Ordered":         "text-slate-300 border-slate-500/40 bg-slate-500/10",
  "Out for Delivery":"text-amber-300 border-amber-500/40 bg-amber-500/10",
  "Delivered":       "text-emerald-300 border-emerald-500/40 bg-emerald-500/10",
  "Cancelled":       "text-rose-300 border-rose-500/40 bg-rose-500/10",
  "Returned":        "text-orange-300 border-orange-500/40 bg-orange-500/10",
};

const ReferralOrdersTab = () => {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => { setPage(1); }, [filter, status, search]);

  const load = () => {
    const params = { ...resolveRangeParams(filter), delivery_status: status, page, page_size: PAGE_SIZE };
    if (search) params.search = search;
    axios.get(`${API}/shop/referral-orders`, { params })
      .then((r) => { setRows(r.data.items || []); setTotal(r.data.total || 0); })
      .catch(() => toast.error("Failed to load"));
  };
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [filter, status, page, search]); // eslint-disable-line

  const changeStatus = async (row, next) => {
    const snap = rows;
    setRows((r) => r.map((x) => x.id === row.id ? { ...x, delivery_status: next } : x));
    try {
      await axios.patch(`${API}/shop/referral-orders/${row.id}/delivery-status`, { delivery_status: next });
      toast.success(`Status updated — reflected in User app for ${row.user_name}`);
    } catch {
      setRows(snap);
      toast.error("Update failed");
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const buildExportRows = async () => {
    const params = { ...resolveRangeParams(filter), delivery_status: status, page: 1, page_size: 1000 };
    if (search) params.search = search;
    const r = await axios.get(`${API}/shop/referral-orders`, { params });
    return (r.data.items || []).map((o) => ({
      "Order ID": o.order_id,
      "User": o.user_name, "Coupon": o.coupon_code, "Guruji": o.guruji_name,
      "Product": o.product_name, "Price (INR)": o.product_price, "Size": o.product_size,
      "Quantity": o.quantity, "Total (INR)": o.total_amount,
      "Delivery Status": o.delivery_status,
      "Ordered At": (() => { try { return format(new Date(o.ordered_at), "yyyy-MM-dd HH:mm"); } catch { return ""; } })(),
    }));
  };

  return (
    <div className="space-y-4" data-testid="ref-orders-tab">
      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between flex-wrap">
        <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-secondary/60 w-full md:w-96">
          <MagnifyingGlass size={16} className="text-muted-foreground" />
          <input
            data-testid="ref-orders-search"
            placeholder="Search by user, coupon, guruji, product or order ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="h-10 w-48 border-border bg-secondary/60" data-testid="ref-orders-status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Delivery Status</SelectItem>
              {DELIVERY.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
          <ExportButtons getRows={buildExportRows} filenameBase="referral-orders" sheetName="Referral Orders" testIdPrefix="ref-orders-export" />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {rows.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No coupon orders found.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium">Order ID</th>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Coupon</th>
                  <th className="px-4 py-3 font-medium">Guruji</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Size</th>
                  <th className="px-4 py-3 font-medium text-right">Price</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Delivery Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((o) => (
                  <tr key={o.id} data-testid={`ref-order-row-${o.id}`} className="hover:bg-secondary/40">
                    <td className="px-4 py-3 font-mono text-xs">{o.order_id}</td>
                    <td className="px-4 py-3">
                      <div>{o.user_name}</div>
                      <div className="text-[10px] text-muted-foreground">{o.user_phone}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded border border-primary/40 bg-primary/10 text-primary">
                        <Ticket size={11} weight="bold" /> {o.coupon_code}
                      </span>
                    </td>
                    <td className="px-4 py-3">{o.guruji_name}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {o.product_image ? <img src={o.product_image} alt="" className="h-9 w-9 rounded object-cover border border-border" /> : null}
                        <div>
                          <div>{o.product_name}</div>
                          <div className="text-[10px] text-muted-foreground">{o.product_id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{o.product_size}</td>
                    <td className="px-4 py-3 tabular-nums text-right">₹ {inr.format(o.total_amount)}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{(() => { try { return format(new Date(o.ordered_at), "d MMM, HH:mm"); } catch { return "—"; } })()}</td>
                    <td className="px-4 py-3">
                      <Select value={o.delivery_status} onValueChange={(v) => changeStatus(o, v)}>
                        <SelectTrigger
                          className={["h-8 w-40 text-xs", COLOR[o.delivery_status] || "border-border bg-secondary/60"].join(" ")}
                          data-testid={`ref-delivery-${o.id}`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {DELIVERY.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        </SelectContent>
                      </Select>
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
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="h-8 px-3 rounded-md border border-border bg-secondary/60 text-xs disabled:opacity-50" data-testid="ref-orders-prev">Prev</button>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-8 px-3 rounded-md border border-border bg-secondary/60 text-xs disabled:opacity-50" data-testid="ref-orders-next">Next</button>
        </div>
      </div>
    </div>
  );
};

export default ReferralOrdersTab;
