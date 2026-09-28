import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import ExportButtons from "@/components/ExportButtons";
import { resolveRangeParams } from "@/lib/filters";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { MagnifyingGlass, MoonStars } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const inr = new Intl.NumberFormat("en-IN");
const STATUS_COLOR = {
  success: "text-emerald-400 border-emerald-500/40 bg-emerald-500/10",
  failed:  "text-rose-400 border-rose-500/40 bg-rose-500/10",
  refunded:"text-amber-400 border-amber-500/40 bg-amber-500/10",
};

const KundliPaymentsTab = () => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [kType, setKType] = useState("all");
  const [search, setSearch] = useState("");
  const [data, setData] = useState({ items: [], totals: { total: 0, amount: 0 } });

  useEffect(() => {
    const t = setTimeout(() => {
      const params = { ...resolveRangeParams(filter), kundli_type: kType };
      if (search) params.search = search;
      axios.get(`${API}/payments/kundlis`, { params })
        .then((r) => setData(r.data))
        .catch(() => toast.error("Failed to load"));
    }, 200);
    return () => clearTimeout(t);
  }, [filter, kType, search]);

  return (
    <div className="space-y-4" data-testid="pay-kundli-tab">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Pill label="Payments" value={inr.format(data.totals.total)} testId="pk-total" />
        <Pill label="Amount collected" value={`₹ ${inr.format(data.totals.amount)}`} tone="good" testId="pk-amount" />
      </div>
      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between flex-wrap">
        <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-secondary/60 w-full md:w-80">
          <MagnifyingGlass size={16} className="text-muted-foreground" />
          <input data-testid="pk-search" placeholder="Search by user, phone or payment ID…" value={search} onChange={(e) => setSearch(e.target.value)} className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground" />
        </div>
        <div className="flex items-center gap-2">
          <Select value={kType} onValueChange={setKType}>
            <SelectTrigger className="h-10 w-48 border-border bg-secondary/60" data-testid="pk-type"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all" data-testid="pk-type-all">All Types</SelectItem>
              <SelectItem value="kundli" data-testid="pk-type-kundli">Kundli</SelectItem>
              <SelectItem value="matching" data-testid="pk-type-matching">Kundli Matching</SelectItem>
              <SelectItem value="muhurt" data-testid="pk-type-muhurt">Muhurt Checking</SelectItem>
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
          <ExportButtons
            getRows={() => (data.items || []).map((p) => ({
              "Payment ID": p.payment_id, "User": p.user_name, "Phone": p.user_phone,
              "Type": p.kundli_type === "matching" ? "Kundli Matching" : p.kundli_type === "muhurt" ? "Muhurt Checking" : "Kundli",
              "Amount (INR)": p.amount, "Status": p.payment_status,
              "Date": format(new Date(p.created_at), "yyyy-MM-dd HH:mm"),
              "Transaction ID": p.transaction_id,
            }))}
            filenameBase="kundli-payments"
            sheetName="KundliPayments"
            testIdPrefix="pk-export"
          />
        </div>
      </div>
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {data.items.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No payments in this range.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium">Payment ID</th>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.slice(0, 200).map((p) => (
                  <tr key={p.id} data-testid={`pk-row-${p.id}`} className="hover:bg-secondary/40">
                    <td className="px-4 py-3 font-mono text-xs">{p.payment_id}</td>
                    <td className="px-4 py-3">{p.user_name}</td>
                    <td className="px-4 py-3 tabular-nums">{p.user_phone}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest px-2 py-1 rounded border border-primary/40 bg-primary/10 text-primary">
                        <MoonStars size={11} weight="duotone" /> {p.kundli_type === "matching" ? "Kundli Matching" : p.kundli_type === "muhurt" ? "Muhurt Checking" : "Kundli"}
                      </span>
                    </td>
                    <td className="px-4 py-3">{format(new Date(p.created_at), "d MMM yyyy")}</td>
                    <td className="px-4 py-3 tabular-nums">{format(new Date(p.created_at), "HH:mm")}</td>
                    <td className="px-4 py-3 tabular-nums font-medium">₹ {inr.format(p.amount)}</td>
                    <td className="px-4 py-3">
                      <span className={["text-[10px] uppercase tracking-widest px-2 py-1 rounded border", STATUS_COLOR[p.payment_status]].join(" ")}>{p.payment_status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const Pill = ({ label, value, tone, testId }) => (
  <div className="rounded-lg border border-border bg-card p-4" data-testid={testId}>
    <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{label}</div>
    <div className={["text-xl font-semibold tracking-tight mt-2", tone === "good" ? "text-emerald-400" : ""].join(" ")}>{value}</div>
  </div>
);

export default KundliPaymentsTab;
