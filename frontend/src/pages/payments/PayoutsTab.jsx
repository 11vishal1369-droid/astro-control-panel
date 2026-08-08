import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import ExportButtons from "@/components/ExportButtons";
import { resolveRangeParams } from "@/lib/filters";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { MagnifyingGlass, CheckCircle, ArrowCounterClockwise } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const inr = new Intl.NumberFormat("en-IN");
const compactInr = (n) => (n >= 1_00_000 ? `${(n / 1_00_000).toFixed(2)} L` : n >= 1_000 ? `${(n / 1_000).toFixed(1)}K` : String(n));

const PayoutsTab = () => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [statusFilter, setStatusFilter] = useState("all");
  const [gurujiFilter, setGurujiFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [data, setData] = useState({ items: [], totals: {} });
  const [gurujis, setGurujis] = useState([]);
  const [correction, setCorrection] = useState(null); // row to un-mark

  useEffect(() => { axios.get(`${API}/gurujis`).then((r) => setGurujis(r.data.items)); }, []);

  const load = () => {
    const params = { ...resolveRangeParams(filter), payout_status: statusFilter };
    if (gurujiFilter !== "all") params.guruji_id = gurujiFilter;
    if (search) params.search = search;
    axios.get(`${API}/payouts`, { params }).then((r) => setData(r.data)).catch(() => toast.error("Failed to load"));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [filter, statusFilter, gurujiFilter, search]); // eslint-disable-line react-hooks/exhaustive-deps

  const markPaid = async (row) => {
    try {
      await axios.post(`${API}/payouts/${row.id}/mark-paid`, { paid: true });
      toast.success(`Marked paid — synced to ${row.guruji_name}'s wallet`);
      load();
    } catch { toast.error("Update failed"); }
  };
  const undoPaid = async (row) => {
    try {
      await axios.post(`${API}/payouts/${row.id}/mark-paid`, { paid: false });
      toast.success("Reverted to unpaid");
      setCorrection(null);
      load();
    } catch { toast.error("Update failed"); }
  };

  return (
    <div className="space-y-4" data-testid="pay-payouts-tab">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Pill label="Payouts" value={inr.format(data.totals.total ?? 0)} testId="po-total" />
        <Pill label="Paid" value={`₹ ${compactInr(data.totals.paid ?? 0)}`} tone="good" testId="po-paid" />
        <Pill label="Unpaid" value={`₹ ${compactInr(data.totals.unpaid ?? 0)}`} tone="warn" testId="po-unpaid" />
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between flex-wrap">
        <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-secondary/60 w-full md:w-80">
          <MagnifyingGlass size={16} className="text-muted-foreground" />
          <input data-testid="po-search" placeholder="Search by guruji, phone, user, payout ID…" value={search} onChange={(e) => setSearch(e.target.value)} className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground" />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-10 w-36 border-border bg-secondary/60" data-testid="po-status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="unpaid">Unpaid</SelectItem>
            </SelectContent>
          </Select>
          <Select value={gurujiFilter} onValueChange={setGurujiFilter}>
            <SelectTrigger className="h-10 w-48 border-border bg-secondary/60" data-testid="po-guruji"><SelectValue placeholder="Guruji" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Gurujis</SelectItem>
              {gurujis.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
          <ExportButtons
            getRows={() => (data.items || []).map((r) => ({
              "Payout ID": r.payout_id,
              "Guruji": r.guruji_name, "Guruji Phone": r.guruji_phone,
              "User": r.user_name, "Consult ID": r.consult_id,
              "Type": r.type, "Duration (min)": r.duration_min,
              "Amount (INR)": r.amount, "Guruji Amount": r.guruji_amount,
              "Commission": r.platform_commission,
              "When": format(new Date(r.started_at), "yyyy-MM-dd HH:mm"),
              "Status": r.payout_status, "Reference": r.payout_reference || "",
            }))}
            filenameBase="payouts"
            sheetName="Payouts"
            testIdPrefix="payouts-export"
          />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {data.items.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No payouts.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium">Payout ID</th>
                  <th className="px-4 py-3 font-medium">Guruji</th>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Consult</th>
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">Guruji ₹</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.slice(0, 300).map((r) => (
                  <tr key={r.id} data-testid={`po-row-${r.id}`} className="hover:bg-secondary/40">
                    <td className="px-4 py-3 font-mono text-xs">{r.payout_id}</td>
                    <td className="px-4 py-3">
                      <div>{r.guruji_name}</div>
                      <div className="text-[10px] text-muted-foreground tabular-nums">{r.guruji_phone}</div>
                    </td>
                    <td className="px-4 py-3">{r.user_name}</td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs">{r.consult_id}</div>
                      <div className="text-[10px] text-muted-foreground uppercase tracking-widest">{r.type} • {r.duration_min}m</div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{format(new Date(r.started_at), "d MMM, HH:mm")}</td>
                    <td className="px-4 py-3 tabular-nums font-medium">₹ {inr.format(r.guruji_amount)}</td>
                    <td className="px-4 py-3">
                      <span className={["text-[10px] uppercase tracking-widest px-2 py-1 rounded border",
                        r.payout_status === "Paid" ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                                                   : "text-amber-400 border-amber-500/30 bg-amber-500/10"].join(" ")}>{r.payout_status}</span>
                      {r.payout_paid_at ? <div className="text-[10px] text-muted-foreground mt-0.5">{format(new Date(r.payout_paid_at), "d MMM, HH:mm")} • {r.marked_paid_by}</div> : null}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{r.payout_reference || "—"}</td>
                    <td className="px-4 py-3 text-right">
                      {r.payout_status === "Unpaid" ? (
                        <Button size="sm" onClick={() => markPaid(r)} data-testid={`po-mark-paid-${r.id}`} className="h-7 px-2 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-400">
                          <CheckCircle size={12} className="mr-1" weight="bold" /> Mark Paid
                        </Button>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setCorrection(r)} data-testid={`po-undo-${r.id}`} className="h-7 px-2 border-border">
                          <ArrowCounterClockwise size={12} className="mr-1" /> Correct
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={!!correction} onOpenChange={(v) => !v && setCorrection(null)}>
        <DialogContent className="bg-card border-border max-w-sm" data-testid="po-correct-dialog">
          <DialogTitle>Revert payout to Unpaid?</DialogTitle>
          <DialogDescription>This is logged in the audit trail. The original payout record is preserved.</DialogDescription>
          <div className="text-sm space-y-1 mt-2">
            <div>Guruji: <span className="font-medium">{correction?.guruji_name}</span></div>
            <div>Amount: <span className="tabular-nums">₹ {inr.format(correction?.guruji_amount ?? 0)}</span></div>
            <div>Reference: <span className="font-mono text-xs">{correction?.payout_reference}</span></div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setCorrection(null)} className="border-border">Cancel</Button>
            <Button onClick={() => undoPaid(correction)} data-testid="po-correct-confirm" className="bg-rose-500/15 border border-rose-500/40 text-rose-400 hover:bg-rose-500/25">Revert to Unpaid</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const Pill = ({ label, value, tone, testId }) => (
  <div className="rounded-lg border border-border bg-card p-4" data-testid={testId}>
    <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{label}</div>
    <div className={["text-xl font-semibold tracking-tight mt-2",
      tone === "good" ? "text-emerald-400" : tone === "warn" ? "text-amber-400" : ""].join(" ")}>{value}</div>
  </div>
);

export default PayoutsTab;
