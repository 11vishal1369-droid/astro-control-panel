import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import ExportButtons from "@/components/ExportButtons";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Plus, PencilSimple, Trash, Ticket } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const emptyDraft = {
  code: "", discount_type: "percent", discount_value: "",
  min_order_amount: "", max_discount: "",
  start_date: new Date().toISOString().slice(0, 10),
  expiry_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  usage_limit: "", active: true,
};

const CouponsTab = () => {
  const [rows, setRows] = useState([]);
  const [draft, setDraft] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = () => axios.get(`${API}/shop/coupons`).then((r) => setRows(r.data.items)).catch(() => toast.error("Failed to load coupons"));
  useEffect(() => { load(); }, []);

  const startNew = () => { setEditingId(null); setDraft(emptyDraft); };
  const startEdit = (c) => {
    setEditingId(c.id);
    setDraft({
      code: c.code,
      discount_type: c.discount_type,
      discount_value: String(c.discount_value),
      min_order_amount: c.min_order_amount == null ? "" : String(c.min_order_amount),
      max_discount:     c.max_discount     == null ? "" : String(c.max_discount),
      start_date: c.start_date,
      expiry_date: c.expiry_date,
      usage_limit: c.usage_limit == null ? "" : String(c.usage_limit),
      active: !!c.active,
    });
  };

  const save = async () => {
    const parseNum = (v) => v === "" ? null : Number(v);
    const val = parseNum(draft.discount_value);
    if (!draft.code.trim()) return toast.error("Code required");
    if (!Number.isFinite(val) || val <= 0) return toast.error("Enter a valid discount");
    if (!draft.start_date || !draft.expiry_date) return toast.error("Start and expiry dates required");
    if (draft.expiry_date < draft.start_date) return toast.error("Expiry must be on or after start date");
    const payload = {
      code: draft.code.trim().toUpperCase(),
      discount_type: draft.discount_type,
      discount_value: val,
      min_order_amount: parseNum(draft.min_order_amount),
      max_discount: parseNum(draft.max_discount),
      start_date: draft.start_date,
      expiry_date: draft.expiry_date,
      usage_limit: parseNum(draft.usage_limit),
      active: draft.active,
    };
    try {
      if (editingId) {
        // eslint-disable-next-line no-unused-vars
        const { code, ...patch } = payload;
        await axios.patch(`${API}/shop/coupons/${editingId}`, patch);
        toast.success("Coupon updated");
      } else {
        await axios.post(`${API}/shop/coupons`, payload);
        toast.success("Coupon created — live in both apps");
      }
      setDraft(null); setEditingId(null); load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Save failed");
    }
  };

  const toggle = async (c, active) => {
    await axios.patch(`${API}/shop/coupons/${c.id}`, { active });
    toast.success(active ? "Coupon activated" : "Coupon deactivated");
    load();
  };

  const doDelete = async () => {
    await axios.delete(`${API}/shop/coupons/${deleting.id}`);
    toast.success("Coupon deleted");
    setDeleting(null);
    load();
  };

  const buildExportRows = () => rows.map((c) => ({
    "Code": c.code,
    "Discount": c.discount_type === "percent" ? `${c.discount_value}%` : `₹${c.discount_value}`,
    "Min Order": c.min_order_amount ?? "",
    "Max Discount": c.max_discount ?? "",
    "Start": c.start_date,
    "Expiry": c.expiry_date,
    "Usage Limit": c.usage_limit ?? "",
    "Used": c.used_count,
    "Status": c.active ? "Active" : "Inactive",
  }));

  const fmtDiscount = (c) => c.discount_type === "percent" ? `${c.discount_value}% off` : `₹${c.discount_value} off`;

  return (
    <div className="space-y-4" data-testid="coupons-tab">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="text-sm text-muted-foreground">{rows.length} coupons configured.</div>
        <div className="flex items-center gap-2">
          <ExportButtons getRows={buildExportRows} filenameBase="shop-coupons" sheetName="Coupons" testIdPrefix="coupons-export" />
          <Button onClick={startNew} className="bg-primary hover:bg-primary/90" data-testid="btn-add-coupon"><Plus size={13} weight="bold" className="mr-1" /> New Coupon</Button>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {rows.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No coupons yet — click New Coupon to create one.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium">Code</th>
                  <th className="px-4 py-3 font-medium">Discount</th>
                  <th className="px-4 py-3 font-medium">Validity</th>
                  <th className="px-4 py-3 font-medium">Usage</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((c) => (
                  <tr key={c.id} data-testid={`coupon-row-${c.id}`} className="hover:bg-secondary/40">
                    <td className="px-4 py-3 font-mono font-semibold text-primary">{c.code}</td>
                    <td className="px-4 py-3">
                      <div>{fmtDiscount(c)}</div>
                      <div className="text-[11px] text-muted-foreground">Min ₹{c.min_order_amount ?? 0}{c.max_discount ? ` • Max ₹${c.max_discount}` : ""}</div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {format(new Date(c.start_date), "d MMM yyyy")} → {format(new Date(c.expiry_date), "d MMM yyyy")}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{c.used_count}{c.usage_limit ? ` / ${c.usage_limit}` : ""}</td>
                    <td className="px-4 py-3">
                      <span className={"text-[10px] uppercase tracking-widest px-2 py-1 rounded border " + (c.active ? "text-emerald-400 border-emerald-500/40 bg-emerald-500/10" : "text-muted-foreground border-border bg-secondary")}>{c.active ? "Active" : "Inactive"}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Switch checked={!!c.active} onCheckedChange={(v) => toggle(c, v)} data-testid={`coupon-toggle-${c.id}`} />
                        <button onClick={() => startEdit(c)} data-testid={`coupon-edit-${c.id}`} className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-primary/40 text-xs"><PencilSimple size={12} /> Edit</button>
                        <button onClick={() => setDeleting(c)} data-testid={`coupon-delete-${c.id}`} className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-rose-500/40 text-xs text-rose-300"><Trash size={12} /> Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={!!draft} onOpenChange={(v) => { if (!v) { setDraft(null); setEditingId(null); } }}>
        <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto" data-testid="coupon-dialog">
          <DialogTitle className="text-base flex items-center gap-2"><Ticket size={16} className="text-primary" /> {editingId ? "Edit Coupon" : "New Coupon"}</DialogTitle>
          <DialogDescription>Coupons here are available in both User and Guruji apps at checkout.</DialogDescription>
          {draft && (
            <div className="space-y-3">
              <Field label="Coupon Code">
                <Input value={draft.code} disabled={!!editingId} onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })} placeholder="WELCOME10" data-testid="coupon-field-code" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Discount Type">
                  <Select value={draft.discount_type} onValueChange={(v) => setDraft({ ...draft, discount_type: v })}>
                    <SelectTrigger className="h-10 border-border bg-secondary/60"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">Percentage (%)</SelectItem>
                      <SelectItem value="fixed">Fixed Amount (₹)</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label={draft.discount_type === "percent" ? "Discount %" : "Discount ₹"}>
                  <Input type="number" min="0" step="0.01" value={draft.discount_value} onChange={(e) => setDraft({ ...draft, discount_value: e.target.value })} data-testid="coupon-field-value" />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Min Order (₹) — optional">
                  <Input type="number" min="0" step="0.01" value={draft.min_order_amount} onChange={(e) => setDraft({ ...draft, min_order_amount: e.target.value })} />
                </Field>
                <Field label="Max Discount (₹) — optional">
                  <Input type="number" min="0" step="0.01" value={draft.max_discount} onChange={(e) => setDraft({ ...draft, max_discount: e.target.value })} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Start Date"><Input type="date" value={draft.start_date} onChange={(e) => setDraft({ ...draft, start_date: e.target.value })} data-testid="coupon-field-start" /></Field>
                <Field label="Expiry Date"><Input type="date" value={draft.expiry_date} onChange={(e) => setDraft({ ...draft, expiry_date: e.target.value })} data-testid="coupon-field-expiry" /></Field>
              </div>
              <Field label="Usage Limit — optional">
                <Input type="number" min="0" step="1" value={draft.usage_limit} onChange={(e) => setDraft({ ...draft, usage_limit: e.target.value })} placeholder="Leave empty for unlimited" />
              </Field>
              <div className="flex items-center gap-2">
                <Switch checked={draft.active} onCheckedChange={(v) => setDraft({ ...draft, active: v })} data-testid="coupon-field-active" />
                <span className="text-sm">Active</span>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => { setDraft(null); setEditingId(null); }} className="border-border">Cancel</Button>
                <Button onClick={save} className="bg-primary hover:bg-primary/90" data-testid="coupon-save">{editingId ? "Save Changes" : "Save Coupon"}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(v) => !v && setDeleting(null)}>
        <AlertDialogContent data-testid="coupon-delete-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this coupon?</AlertDialogTitle>
            <AlertDialogDescription>Removing <strong>{deleting?.code}</strong> stops it from working in both apps immediately.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={doDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

const Field = ({ label, children }) => (
  <div className="space-y-1"><Label className="text-xs text-muted-foreground">{label}</Label>{children}</div>
);

export default CouponsTab;
