import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { MoonStars, Heart, SunHorizon, PencilSimple, CheckCircle, ArrowClockwise } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const inr = new Intl.NumberFormat("en-IN");

const SERVICE_META = {
  kundli:          { icon: MoonStars,  blurb: "Detailed birth-chart (janma kundli) report generation." },
  kundli_matching: { icon: Heart,      blurb: "Compatibility / gun-milan report for two profiles." },
  muhurt_checking: { icon: SunHorizon, blurb: "Auspicious date & time (shubh muhurt) checking." },
};

const UpdatePricing = () => {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // service row
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    axios.get(`${API}/pricing`)
      .then((r) => setServices(r.data.items || []))
      .catch(() => toast.error("Failed to load pricing"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const openEdit = (s) => { setEditing(s); setDraft(String(s.price)); };
  const save = async () => {
    const price = Number(draft);
    if (!Number.isFinite(price) || price <= 0) { toast.error("Enter a valid price greater than 0"); return; }
    setSaving(true);
    try {
      await axios.patch(`${API}/pricing/${editing.id}`, { price });
      toast.success(`${editing.name} price updated to ₹ ${inr.format(price)} — User App will charge the new price on the next purchase`);
      setEditing(null);
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Update failed");
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-6" data-testid="update-pricing-page">
      <div>
        <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Configuration</div>
        <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">Update Pricing</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-2xl">
          Central price config for User App services. The User App always reads the live price from the backend —
          changing a price here affects only new purchases; old transactions keep their original amount.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => <div key={i} className="rounded-lg border border-border bg-card p-6 h-44 animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4" data-testid="pricing-grid">
          {services.map((s) => {
            const meta = SERVICE_META[s.id] || {};
            const Icon = meta.icon || MoonStars;
            return (
              <div key={s.id} className="rounded-lg border border-border bg-card p-6 flex flex-col" data-testid={`pricing-card-${s.id}`}>
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-md border border-primary/40 bg-primary/10 flex items-center justify-center">
                    <Icon size={22} className="text-primary" weight="duotone" />
                  </div>
                  <div>
                    <div className="font-semibold">{s.name}</div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">{s.id}</div>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-3">{meta.blurb}</p>
                <div className="mt-4 flex-1">
                  <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Current Price</div>
                  <div className="text-3xl font-semibold tabular-nums mt-1" data-testid={`pricing-value-${s.id}`}>₹ {inr.format(s.price)}</div>
                  {s.updated_at ? (
                    <div className="text-[10px] text-muted-foreground mt-1">
                      Last updated {(() => { try { return format(new Date(s.updated_at), "d MMM yyyy, HH:mm"); } catch { return ""; } })()} • {s.updated_by}
                    </div>
                  ) : null}
                </div>
                <Button onClick={() => openEdit(s)} data-testid={`pricing-update-${s.id}`} className="mt-4 bg-primary hover:bg-primary/90">
                  <PencilSimple size={14} className="mr-1.5" weight="bold" /> Update Price
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <div className="rounded-lg border border-border bg-secondary/40 p-4 text-xs text-muted-foreground flex items-start gap-2">
        <ArrowClockwise size={14} className="text-primary flex-shrink-0 mt-0.5" />
        <div>
          Prices are stored centrally. New Kundli / Kundli Matching / Muhurt Checking purchases in the User App are
          charged at the price configured here — the backend validates and applies it, so old app versions can never
          charge a stale amount.
        </div>
      </div>

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="bg-card border-border max-w-sm" data-testid="pricing-dialog">
          <DialogTitle>Update {editing?.name} price</DialogTitle>
          <DialogDescription>Only this service changes — the other two prices stay untouched.</DialogDescription>
          {editing && (
            <div className="space-y-4 mt-2">
              <div className="rounded-md border border-border bg-secondary/40 p-3 text-sm flex justify-between">
                <span>Current</span>
                <span className="tabular-nums font-medium">₹ {inr.format(editing.price)}</span>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">New Price (₹)</Label>
                <Input
                  type="number" min="1" step="1" inputMode="numeric"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  data-testid="pricing-input"
                  autoFocus
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="outline" onClick={() => setEditing(null)} className="border-border">Cancel</Button>
                <Button onClick={save} disabled={saving || !draft || Number(draft) <= 0} data-testid="pricing-confirm" className="bg-primary hover:bg-primary/90 disabled:opacity-50">
                  <CheckCircle size={14} className="mr-1.5" weight="bold" /> {saving ? "Saving…" : "Save Price"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UpdatePricing;
