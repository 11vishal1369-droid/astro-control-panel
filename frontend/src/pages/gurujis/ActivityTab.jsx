import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import { resolveRangeParams } from "@/lib/filters";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import PaymentProofUploader from "@/components/PaymentProofUploader";
import { Info, ChatText, Phone, VideoCamera, CheckCircle, Eye, ArrowCounterClockwise } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const inr = new Intl.NumberFormat("en-IN");
const compactInr = (n) => {
  if (n >= 1_00_00_000) return `${(n / 1_00_00_000).toFixed(2)} Cr`;
  if (n >= 1_00_000)    return `${(n / 1_00_000).toFixed(2)} L`;
  if (n >= 1_000)       return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
};

const TYPE_ICON = { chat: ChatText, call: Phone, video: VideoCamera };
const TYPE_COLOR = {
  chat:  "text-sky-400 border-sky-500/40 bg-sky-500/10",
  call:  "text-emerald-400 border-emerald-500/40 bg-emerald-500/10",
  video: "text-primary border-primary/40 bg-primary/10",
};

const ActivityTab = ({ onOpenProfile }) => {
  const [filter, setFilter] = useState({ preset: "30d", start_date: null, end_date: null });
  const [typeFilter, setTypeFilter] = useState("all");
  const [data, setData] = useState({ items: [], totals: { total: 0, amount: 0, total_earned: 0, payable: 0, paid: 0, unpaid: 0 } });
  const [loading, setLoading] = useState(true);
  const [payDialog, setPayDialog] = useState(null);
  const [undoRow, setUndoRow] = useState(null);
  const [txId, setTxId] = useState("");
  const [proof, setProof] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = { type: typeFilter, ...resolveRangeParams(filter) };
      const res = await axios.get(`${API}/consultations`, { params });
      setData(res.data);
    } catch {
      toast.error("Failed to load consultations");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); /* eslint-disable-next-line */ }, [filter, typeFilter]);

  const openPay = (row) => { setPayDialog(row); setTxId(""); setProof(null); };
  const confirmPay = async () => {
    if (!txId.trim()) { toast.error("Transaction ID is required"); return; }
    if (!proof?.url) { toast.error("Payment proof is required"); return; }
    setSaving(true);
    try {
      await axios.post(`${API}/consultations/${payDialog.id}/paid`, {
        paid: true, transaction_id: txId.trim(), proof_url: proof.url,
      });
      toast.success(`Marked paid — reflected in Guruji app for ${payDialog.guruji_name}`);
      setPayDialog(null); setTxId(""); setProof(null);
      fetchData();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Update failed");
    } finally { setSaving(false); }
  };
  const undoPaid = async (row) => {
    try {
      await axios.post(`${API}/consultations/${row.id}/paid`, { paid: false });
      toast.success("Reverted to unpaid");
      setUndoRow(null);
      fetchData();
    } catch { toast.error("Update failed"); }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <SummaryPill label="Consultations" value={inr.format(data.totals.total)} testId="sum-total" />
        <SummaryPill label="Total Earned" value={`₹ ${compactInr(data.totals.total_earned ?? data.totals.amount ?? 0)}`} testId="sum-total-earned" />
        <SummaryPill label="Payable (65%)" value={`₹ ${compactInr(data.totals.payable ?? 0)}`} testId="sum-payable" />
        <SummaryPill label="Unpaid" value={`₹ ${compactInr(data.totals.unpaid)}`} tone="warn" testId="sum-unpaid" />
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between">
        <div className="text-sm text-muted-foreground">
          Total Earned = 100% of consultation. Guruji Payable = 65%. Marking paid syncs to Guruji app instantly.
        </div>
        <div className="flex items-center gap-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-10 w-40 border-border bg-secondary/60" data-testid="type-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" data-testid="type-opt-all">All Types</SelectItem>
              <SelectItem value="chat" data-testid="type-opt-chat">Chat</SelectItem>
              <SelectItem value="call" data-testid="type-opt-call">Call</SelectItem>
              <SelectItem value="video" data-testid="type-opt-video">Video Call</SelectItem>
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden" data-testid="activity-list">
        {loading ? (
          <div className="p-8 text-sm text-muted-foreground">Loading…</div>
        ) : data.items.length === 0 ? (
          <div className="p-10 text-sm text-muted-foreground">No consultations for this filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium">Guruji</th>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Duration</th>
                  <th className="px-4 py-3 font-medium">Rate</th>
                  <th className="px-4 py-3 font-medium">Total Earned</th>
                  <th className="px-4 py-3 font-medium">Payable</th>
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">Paid</th>
                  <th className="px-4 py-3 font-medium text-right">Info</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.slice(0, 200).map((r) => {
                  const Icon = TYPE_ICON[r.type];
                  return (
                    <tr key={r.id} data-testid={`activity-row-${r.id}`} className="hover:bg-secondary/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img src={r.guruji_photo} alt={r.guruji_name} className="h-8 w-8 rounded-full object-cover border border-border" />
                          <div className="min-w-0">
                            <div className="font-medium truncate">{r.guruji_name}</div>
                            <div className="text-[10px] font-mono text-muted-foreground">{r.consult_id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <img src={r.user_avatar} alt={r.user_name} className="h-7 w-7 rounded-full object-cover border border-border" />
                          <span className="truncate">{r.user_name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={["inline-flex items-center gap-1 text-[10px] uppercase tracking-widest px-2 py-1 rounded border", TYPE_COLOR[r.type]].join(" ")}>
                          <Icon size={12} weight="bold" /> {r.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{r.duration_min} min</td>
                      <td className="px-4 py-3 tabular-nums text-muted-foreground">₹ {r.per_minute_rate}</td>
                      <td className="px-4 py-3 tabular-nums">₹ {inr.format(r.total_earned ?? r.amount)}</td>
                      <td className="px-4 py-3 tabular-nums font-medium text-emerald-400">₹ {inr.format(r.payable ?? Math.round((r.amount || 0) * 0.65))}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {format(new Date(r.started_at), "d MMM, HH:mm")}
                      </td>
                      <td className="px-4 py-3">
                        {r.paid ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded border text-emerald-400 border-emerald-500/30 bg-emerald-500/10">Paid</span>
                            {r.payment_proof_url ? (
                              <a href={r.payment_proof_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border border-border hover:border-primary hover:text-primary" data-testid={`proof-view-${r.id}`}>
                                <Eye size={10} /> Proof
                              </a>
                            ) : null}
                            <button onClick={() => setUndoRow(r)} className="text-[10px] px-1.5 py-0.5 rounded border border-border hover:border-rose-500/40 hover:text-rose-400" data-testid={`unpay-btn-${r.id}`}>
                              <ArrowCounterClockwise size={10} className="inline" />
                            </button>
                          </div>
                        ) : (
                          <Button size="sm" onClick={() => openPay(r)} data-testid={`pay-btn-${r.id}`} className="h-7 px-2 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-400">
                            <CheckCircle size={11} className="mr-1" weight="bold" /> Mark Paid
                          </Button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          data-testid={`open-profile-${r.guruji_id}`}
                          onClick={() => onOpenProfile(r.guruji_id)}
                          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-primary/40 text-xs transition-colors"
                          title="Get Info"
                        >
                          <Info size={14} className="text-primary" /> Get Info
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data.items.length > 200 ? (
          <div className="p-3 text-xs text-muted-foreground text-center border-t border-border">
            Showing first 200 of {data.items.length} — narrow the date range to see more.
          </div>
        ) : null}
      </div>

      {/* Mark Paid dialog */}
      <Dialog open={!!payDialog} onOpenChange={(v) => !v && setPayDialog(null)}>
        <DialogContent className="bg-card border-border max-w-md" data-testid="consult-pay-dialog">
          <DialogTitle>Mark consultation as Paid</DialogTitle>
          <DialogDescription>Transaction ID and Payment Proof are both required. Visible in Guruji app.</DialogDescription>
          {payDialog && (
            <div className="space-y-4 mt-2">
              <div className="rounded-md border border-border bg-secondary/40 p-3 text-sm">
                <div className="flex justify-between"><span>Guruji</span><span className="font-medium">{payDialog.guruji_name}</span></div>
                <div className="flex justify-between mt-1"><span>Consult</span><span className="font-mono text-xs">{payDialog.consult_id}</span></div>
                <div className="flex justify-between mt-1"><span>Total Earned</span><span className="tabular-nums">₹ {inr.format(payDialog.total_earned ?? payDialog.amount)}</span></div>
                <div className="flex justify-between mt-1"><span>Payable (65%)</span><span className="tabular-nums font-medium text-emerald-400">₹ {inr.format(payDialog.payable ?? Math.round((payDialog.amount || 0) * 0.65))}</span></div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Transaction ID <span className="text-rose-400">*</span></Label>
                <Input value={txId} onChange={(e) => setTxId(e.target.value)} placeholder="e.g. UPI12345… or bank ref" data-testid="consult-pay-txid" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Payment Proof <span className="text-rose-400">*</span></Label>
                <PaymentProofUploader value={proof} onChange={setProof} testId="consult-pay-proof" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setPayDialog(null)} className="border-border">Cancel</Button>
                <Button onClick={confirmPay} disabled={saving || !txId.trim() || !proof?.url} data-testid="consult-pay-confirm" className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25 disabled:opacity-50">
                  <CheckCircle size={14} className="mr-1.5" weight="bold" /> {saving ? "Saving…" : "Confirm Paid"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!undoRow} onOpenChange={(v) => !v && setUndoRow(null)}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogTitle>Revert to Unpaid?</DialogTitle>
          <DialogDescription>The transaction ID and proof will be cleared. Guruji app will show unpaid.</DialogDescription>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setUndoRow(null)} className="border-border">Cancel</Button>
            <Button onClick={() => undoPaid(undoRow)} className="bg-rose-500/15 border border-rose-500/40 text-rose-400 hover:bg-rose-500/25">Revert</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const SummaryPill = ({ label, value, tone, testId }) => {
  const toneClass = tone === "good" ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                   : tone === "warn" ? "text-amber-400 border-amber-500/30 bg-amber-500/10" : "";
  return (
    <div className="rounded-lg border border-border bg-card p-4" data-testid={testId}>
      <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{label}</div>
      <div className={["text-xl font-semibold tracking-tight mt-2 inline-block", tone ? "px-2 py-0.5 border rounded " + toneClass : ""].join(" ")}>
        {value}
      </div>
    </div>
  );
};

export default ActivityTab;
