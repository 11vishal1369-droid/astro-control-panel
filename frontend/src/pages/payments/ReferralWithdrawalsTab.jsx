import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import ExportButtons from "@/components/ExportButtons";
import { resolveRangeParams } from "@/lib/filters";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { MagnifyingGlass, CheckCircle, Info, Ticket, Eye } from "@phosphor-icons/react";
import PaymentProofUploader from "@/components/PaymentProofUploader";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const inr = new Intl.NumberFormat("en-IN");
const compact = (n) => (n >= 1_00_000 ? `${(n / 1_00_000).toFixed(2)} L` : n >= 1_000 ? `${(n / 1_000).toFixed(1)}K` : String(n));

const ReferralWithdrawalsTab = () => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState({ total: 0, paid: 0, unpaid: 0 });
  const [payDialog, setPayDialog] = useState(null);       // withdrawal being marked paid
  const [infoDialog, setInfoDialog] = useState(null);     // { withdrawal, items, sum }
  const [txId, setTxId] = useState("");
  const [proof, setProof] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = () => {
    const params = { ...resolveRangeParams(filter), status };
    if (search) params.search = search;
    axios.get(`${API}/referral-withdrawals`, { params })
      .then((r) => { setRows(r.data.items || []); setTotals(r.data.totals || { total: 0, paid: 0, unpaid: 0 }); })
      .catch(() => toast.error("Failed to load withdrawals"));
  };
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [filter, status, search]); // eslint-disable-line

  const openPay = (row) => {
    setPayDialog(row); setTxId(""); setProof(null);
  };
  const confirmPay = async () => {
    if (!txId.trim()) { toast.error("Transaction ID is required"); return; }
    if (!proof?.url)  { toast.error("Payment proof is required"); return; }
    setSaving(true);
    try {
      await axios.post(`${API}/referral-withdrawals/${payDialog.id}/mark-paid`, {
        transaction_id: txId.trim(),
        proof_url: proof.url,
      });
      toast.success(`Marked paid — synced to ${payDialog.guruji_name}'s Guruji app`);
      setPayDialog(null); setTxId(""); setProof(null);
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const openInfo = async (row) => {
    try {
      const r = await axios.get(`${API}/referral-withdrawals/${row.id}/earnings`);
      setInfoDialog(r.data);
    } catch { toast.error("Failed to load details"); }
  };

  return (
    <div className="space-y-4" data-testid="ref-wd-tab">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Pill label="Requests" value={inr.format(totals.total || 0)} testId="rw-total" />
        <Pill label="Paid"     value={`₹ ${compact(totals.paid || 0)}`}   tone="good" testId="rw-paid" />
        <Pill label="Unpaid"   value={`₹ ${compact(totals.unpaid || 0)}`} tone="warn" testId="rw-unpaid" />
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between flex-wrap">
        <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-secondary/60 w-full md:w-96">
          <MagnifyingGlass size={16} className="text-muted-foreground" />
          <input data-testid="rw-search" placeholder="Search by Guruji, request ID, coupon code…" value={search} onChange={(e) => setSearch(e.target.value)} className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground" />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="h-10 w-40 border-border bg-secondary/60" data-testid="rw-status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="Unpaid">Unpaid / Under Process</SelectItem>
              <SelectItem value="Paid">Paid</SelectItem>
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
          <ExportButtons
            getRows={() => rows.map((r) => ({
              "Request ID": r.request_id,
              "Guruji": r.guruji_name, "Guruji ID": r.guruji_id, "Coupon": r.coupon_code,
              "Amount (INR)": r.amount, "Status": r.status,
              "Request Date": (() => { try { return format(new Date(r.request_date), "yyyy-MM-dd HH:mm"); } catch { return ""; } })(),
              "Paid At": r.paid_at ? (() => { try { return format(new Date(r.paid_at), "yyyy-MM-dd HH:mm"); } catch { return ""; } })() : "",
              "Transaction ID": r.transaction_id || "",
              "Proof URL": r.proof_url || "",
            }))}
            filenameBase="referral-withdrawals" sheetName="Withdrawals" testIdPrefix="rw-export"
          />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {rows.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No withdrawal requests.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium">Request ID</th>
                  <th className="px-4 py-3 font-medium">Guruji</th>
                  <th className="px-4 py-3 font-medium">Coupon</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Request Date</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} data-testid={`rw-row-${r.id}`} className="hover:bg-secondary/40">
                    <td className="px-4 py-3 font-mono text-xs">{r.request_id}</td>
                    <td className="px-4 py-3">
                      <div>{r.guruji_name}</div>
                      <div className="text-[10px] text-muted-foreground font-mono">{r.guruji_id}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded border border-primary/40 bg-primary/10 text-primary">
                        <Ticket size={11} weight="bold" /> {r.coupon_code}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums font-medium">₹ {inr.format(r.amount)}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{(() => { try { return format(new Date(r.request_date), "d MMM, HH:mm"); } catch { return "—"; } })()}</td>
                    <td className="px-4 py-3">
                      <span className={["text-[10px] uppercase tracking-widest px-2 py-1 rounded border",
                        r.status === "Paid" ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                                            : "text-amber-400 border-amber-500/30 bg-amber-500/10"].join(" ")}>
                        {r.status === "Paid" ? "Paid" : "Unpaid / Under Process"}
                      </span>
                      {r.paid_at ? <div className="text-[10px] text-muted-foreground mt-0.5">{(() => { try { return format(new Date(r.paid_at), "d MMM, HH:mm"); } catch { return ""; } })()}</div> : null}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {r.status !== "Paid" ? (
                          <Button size="sm" onClick={() => openPay(r)} data-testid={`rw-pay-${r.id}`} className="h-7 px-2 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-400">
                            <CheckCircle size={12} className="mr-1" weight="bold" /> Paid
                          </Button>
                        ) : r.proof_url ? (
                          <a href={r.proof_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] h-7 px-2 rounded border border-border hover:border-primary hover:text-primary" data-testid={`rw-proof-${r.id}`}>
                            <Eye size={11} /> Proof
                          </a>
                        ) : null}
                        <Button size="sm" variant="outline" onClick={() => openInfo(r)} data-testid={`rw-info-${r.id}`} className="h-7 px-2 border-border">
                          <Info size={12} className="mr-1" /> Info
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mark Paid dialog */}
      <Dialog open={!!payDialog} onOpenChange={(v) => !v && setPayDialog(null)}>
        <DialogContent className="bg-card border-border max-w-md" data-testid="rw-pay-dialog">
          <DialogTitle>Mark withdrawal as Paid</DialogTitle>
          <DialogDescription>
            Transaction ID and Payment Proof are both required. This will be visible in the Guruji app.
          </DialogDescription>
          {payDialog && (
            <div className="space-y-4 mt-2">
              <div className="rounded-md border border-border bg-secondary/40 p-3 text-sm">
                <div className="flex justify-between"><span>Guruji</span><span className="font-medium">{payDialog.guruji_name}</span></div>
                <div className="flex justify-between mt-1"><span>Request</span><span className="font-mono text-xs">{payDialog.request_id}</span></div>
                <div className="flex justify-between mt-1"><span>Amount</span><span className="tabular-nums font-medium">₹ {inr.format(payDialog.amount)}</span></div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Transaction ID <span className="text-rose-400">*</span></Label>
                <Input value={txId} onChange={(e) => setTxId(e.target.value)} placeholder="e.g. UPI12345… or NEFT ref" data-testid="rw-pay-txid" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Payment Proof <span className="text-rose-400">*</span></Label>
                <PaymentProofUploader value={proof} onChange={setProof} testId="rw-pay-proof" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setPayDialog(null)} className="border-border">Cancel</Button>
                <Button onClick={confirmPay} disabled={saving || !txId.trim() || !proof?.url} data-testid="rw-pay-confirm" className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25 disabled:opacity-50">
                  <CheckCircle size={14} className="mr-1.5" weight="bold" /> {saving ? "Saving…" : "Confirm Paid"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Info dialog: breakdown of included earnings */}
      <Dialog open={!!infoDialog} onOpenChange={(v) => !v && setInfoDialog(null)}>
        <DialogContent className="bg-card border-border max-w-2xl" data-testid="rw-info-dialog">
          <DialogTitle>Withdrawal breakdown</DialogTitle>
          <DialogDescription>Only the referral earnings included in this specific withdrawal request.</DialogDescription>
          {infoDialog && (
            <div className="space-y-3 mt-2 max-h-[60vh] overflow-y-auto">
              <div className="grid grid-cols-3 gap-2 text-xs">
                <MiniField k="Request" v={infoDialog.withdrawal.request_id} mono />
                <MiniField k="Guruji" v={infoDialog.withdrawal.guruji_name} />
                <MiniField k="Coupon" v={infoDialog.withdrawal.coupon_code} mono />
              </div>
              {infoDialog.items.map((e) => (
                <div key={e.id} className="rounded-md border border-border bg-secondary/30 p-3 text-sm">
                  <div className="grid grid-cols-2 gap-y-1 gap-x-4">
                    <div><span className="text-muted-foreground">Date:</span> {(() => { try { return format(new Date(e.created_at), "d MMM yyyy"); } catch { return "—"; } })()}</div>
                    <div><span className="text-muted-foreground">Order:</span> <span className="font-mono text-xs">{e.order_ref_id}</span></div>
                    <div><span className="text-muted-foreground">Product ID:</span> <span className="font-mono text-xs">{e.product_id}</span></div>
                    <div><span className="text-muted-foreground">Product:</span> {e.product_name}</div>
                    <div><span className="text-muted-foreground">User:</span> {e.user_name}</div>
                    <div><span className="text-muted-foreground">Product Amount:</span> ₹ {inr.format(e.product_amount)}</div>
                    <div><span className="text-muted-foreground">Coupon:</span> <span className="font-mono text-xs">{e.coupon_code}</span></div>
                    <div className="text-emerald-400"><span className="text-muted-foreground">Guruji Earning:</span> ₹ {inr.format(e.earning_amount)}</div>
                  </div>
                </div>
              ))}
              <div className="flex justify-between items-center pt-2 border-t border-border">
                <div className="text-xs text-muted-foreground">{infoDialog.items.length} referral earning{infoDialog.items.length === 1 ? "" : "s"}</div>
                <div className="text-lg font-semibold tabular-nums">Total: ₹ {inr.format(infoDialog.sum)}</div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

const Pill = ({ label, value, tone, testId }) => (
  <div className="rounded-lg border border-border bg-card p-4" data-testid={testId}>
    <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{label}</div>
    <div className={["text-xl font-semibold tracking-tight mt-2", tone === "good" ? "text-emerald-400" : tone === "warn" ? "text-amber-400" : ""].join(" ")}>{value}</div>
  </div>
);

const MiniField = ({ k, v, mono }) => (
  <div className="rounded-md border border-border bg-secondary/30 p-2">
    <div className="text-[9px] uppercase tracking-widest text-muted-foreground">{k}</div>
    <div className={["text-xs mt-0.5", mono ? "font-mono" : ""].join(" ")}>{v}</div>
  </div>
);

export default ReferralWithdrawalsTab;
