import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import DocumentPreviewDialog from "@/components/DocumentPreviewDialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import DateRangeFilter from "@/components/DateRangeFilter";
import { resolveRangeParams } from "@/lib/filters";
import { downloadDocument } from "@/lib/download";
import {
  Star, Phone, IdentificationCard, Certificate, CheckCircle, ChatText,
  VideoCamera, Wallet, Package, Sparkle, Prohibit, ArrowCounterClockwise,
  Eye, DownloadSimple, Ticket, Gift,
} from "@phosphor-icons/react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import PaymentProofUploader from "@/components/PaymentProofUploader";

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

const GurujiProfileSheet = ({ gurujiId, onClose, onStatusChange }) => {
  const [guruji, setGuruji] = useState(null);
  const [preview, setPreview] = useState(null); // {url, title, filename}

  const load = async () => {
    try {
      const res = await axios.get(`${API}/gurujis/${gurujiId}`);
      setGuruji(res.data);
    } catch { toast.error("Failed to load profile"); }
  };

  useEffect(() => {
    if (gurujiId) {
      setGuruji(null);
      load();
    } else {
      setGuruji(null);
    }
    // eslint-disable-next-line
  }, [gurujiId]);

  // In-place wallet update so switching Paid in the History tab does NOT
  // unmount the Tabs tree (which would reset to defaultValue="profile").
  const applyPaidDelta = (amount, nowPaid) => {
    setGuruji((g) => g ? {
      ...g,
      total_paid:   g.total_paid   + (nowPaid ? amount : -amount),
      total_unpaid: g.total_unpaid + (nowPaid ? -amount : amount),
    } : g);
  };

  const toggleDoc = async (docType, current) => {
    try {
      await axios.post(`${API}/gurujis/${gurujiId}/documents/${docType}`, { approved: !current });
      const field = { aadhaar: "aadhaar_approved", certification: "cert_approved" }[docType];
      setGuruji((g) => ({ ...g, [field]: !current }));
      toast.success(`${docType === "aadhaar" ? "Aadhaar" : "Certification"} ${!current ? "approved" : "disapproved"}`);
    } catch { toast.error("Update failed"); }
  };

  const blacklist = async () => {
    try {
      await axios.post(`${API}/gurujis/${gurujiId}/blacklist`);
      setGuruji((g) => ({ ...g, status: "blacklisted" }));
      toast.success(`${guruji.name} blacklisted — barred from the Guruji app`);
      onStatusChange?.();
    } catch { toast.error("Blacklist failed"); }
  };

  const unblacklist = async () => {
    try {
      await axios.post(`${API}/gurujis/${gurujiId}/unblacklist`);
      setGuruji((g) => ({ ...g, status: "approved" }));
      toast.success(`${guruji.name} restored — app access re-enabled`);
      onStatusChange?.();
    } catch { toast.error("Restore failed"); }
  };

  return (
    <Sheet open={!!gurujiId} onOpenChange={(v) => !v && onClose()}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-2xl bg-card border-border p-0 overflow-y-auto"
        data-testid="guruji-profile-sheet"
      >
        <SheetTitle className="sr-only" data-testid="sheet-a11y-title">
          {guruji?.name ? `Guruji Profile — ${guruji.name}` : "Guruji Profile"}
        </SheetTitle>
        <SheetDescription className="sr-only">
          Guruji profile with documents, ratings, orders, consultation history and wallet.
        </SheetDescription>
        {!guruji ? (
          <div className="p-8 text-sm text-muted-foreground">Loading profile…</div>
        ) : (
          <>
            <SheetHeader className="p-6 border-b border-border">
              <div className="flex items-center gap-4">
                <img src={guruji.photo} alt={guruji.name} className="h-16 w-16 rounded-full object-cover border border-primary/40" />
                <div className="text-left min-w-0">
                  <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground flex items-center gap-2">
                    Guruji Profile
                    {guruji.status === "blacklisted" ? (
                      <span className="inline-flex items-center gap-1 text-[9px] uppercase tracking-widest px-1.5 py-0.5 rounded border border-rose-500/40 bg-rose-500/10 text-rose-400">
                        <Prohibit size={10} weight="bold" /> Blacklisted
                      </span>
                    ) : guruji.status === "approved" ? (
                      <span className="inline-flex items-center gap-1 text-[9px] uppercase tracking-widest px-1.5 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
                        <CheckCircle size={10} weight="bold" /> Approved
                      </span>
                    ) : null}
                  </div>
                  <div className="text-2xl tracking-tight font-semibold text-foreground" data-testid="profile-name">{guruji.name}</div>
                  <div className="text-sm text-muted-foreground truncate flex items-center gap-2 mt-1">
                    <Sparkle size={12} className="text-primary" weight="duotone" /> {guruji.specialty}
                    <span className="mx-1">•</span>
                    <Phone size={12} /> {guruji.phone}
                  </div>
                </div>
              </div>

              {(guruji.status === "approved" || guruji.status === "blacklisted") && (
                <div className="mt-4 flex justify-end">
                  {guruji.status === "approved" ? (
                    <Button
                      onClick={blacklist}
                      data-testid="blacklist-btn"
                      variant="outline"
                      size="sm"
                      className="border-rose-500/40 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <Prohibit size={14} className="mr-1.5" weight="bold" /> Blacklist Guruji
                    </Button>
                  ) : (
                    <Button
                      onClick={unblacklist}
                      data-testid="unblacklist-btn"
                      size="sm"
                      className="bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-400"
                    >
                      <ArrowCounterClockwise size={14} className="mr-1.5" weight="bold" /> Restore Access
                    </Button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 mt-4">
                <MiniStat label="Rating" value={`★ ${guruji.avg_rating}`} accent testId="mini-rating" />
                <MiniStat label="Consultations" value={inr.format(guruji.total_consultations)} testId="mini-consults" />
                <MiniStat label="Earnings" value={`₹ ${compactInr(guruji.total_earnings)}`} testId="mini-earnings" />
              </div>
            </SheetHeader>

            <Tabs defaultValue="profile" className="p-6">
              <TabsList className="bg-secondary/60 border border-border w-full grid grid-cols-5 h-10 p-1">
                <TabsTrigger value="profile"       data-testid="prof-tab-profile"  className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">Profile</TabsTrigger>
                <TabsTrigger value="ratings"       data-testid="prof-tab-ratings"  className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">Ratings</TabsTrigger>
                <TabsTrigger value="orders"        data-testid="prof-tab-orders"   className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">Orders</TabsTrigger>
                <TabsTrigger value="consultations" data-testid="prof-tab-consults" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">History</TabsTrigger>
                <TabsTrigger value="wallet"        data-testid="prof-tab-wallet"   className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">Wallet</TabsTrigger>
              </TabsList>

              <TabsContent value="profile" className="mt-4 space-y-4">
                <RateCard guruji={guruji} />
                <CouponCard guruji={guruji} />
                <DocRow
                  icon={IdentificationCard}
                  title="Aadhaar Card"
                  subtitle={guruji.aadhaar_number}
                  filename={`aadhaar-${guruji.name.replace(/\s+/g, "-").toLowerCase()}.jpg`}
                  image={guruji.aadhaar_image}
                  approved={guruji.aadhaar_approved}
                  onToggle={() => toggleDoc("aadhaar", guruji.aadhaar_approved)}
                  onView={() => setPreview({ url: guruji.aadhaar_image, title: `Aadhaar Card — ${guruji.aadhaar_number}`, filename: `aadhaar-${guruji.name.replace(/\s+/g, "-").toLowerCase()}.jpg` })}
                  testId="doc-aadhaar"
                />
                <DocRow
                  icon={Certificate}
                  title="Guruji Certification"
                  subtitle="Verified credentials"
                  filename={`certification-${guruji.name.replace(/\s+/g, "-").toLowerCase()}.jpg`}
                  image={guruji.cert_image}
                  approved={guruji.cert_approved}
                  onToggle={() => toggleDoc("certification", guruji.cert_approved)}
                  onView={() => setPreview({ url: guruji.cert_image, title: `Certification — ${guruji.name}`, filename: `certification-${guruji.name.replace(/\s+/g, "-").toLowerCase()}.jpg` })}
                  testId="doc-cert"
                />
              </TabsContent>

              <TabsContent value="ratings" className="mt-4">
                <RatingsPanel gurujiId={gurujiId} avg={guruji.avg_rating} count={guruji.review_count} />
              </TabsContent>

              <TabsContent value="orders" className="mt-4">
                <OrdersPanel gurujiId={gurujiId} />
              </TabsContent>

              <TabsContent value="consultations" className="mt-4">
                <ConsultationsPanel gurujiId={gurujiId} guruji={guruji} onPaidDelta={applyPaidDelta} onReload={load} />
              </TabsContent>

              <TabsContent value="wallet" className="mt-4">
                <WalletPanel guruji={guruji} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </SheetContent>

      <DocumentPreviewDialog preview={preview} onClose={() => setPreview(null)} />
    </Sheet>
  );
};

const MiniStat = ({ label, value, accent, testId }) => (
  <div className={["rounded-md border p-3", accent ? "border-primary/40 bg-primary/5" : "border-border bg-secondary/40"].join(" ")} data-testid={testId}>
    <div className="text-[9px] uppercase tracking-widest text-muted-foreground">{label}</div>
    <div className={["text-base font-semibold mt-1", accent ? "text-primary" : ""].join(" ")}>{value}</div>
  </div>
);

const RateCard = ({ guruji }) => (
  <div className="rounded-md border border-border bg-secondary/40 p-4">
    <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground mb-2">Per-minute Rate Card</div>
    <div className="grid grid-cols-3 gap-2">
      {[["chat", guruji.rate_chat, ChatText], ["call", guruji.rate_call, Phone], ["video", guruji.rate_video, VideoCamera]].map(([k, v, Icon]) => (
        <div key={k} className="border border-border rounded p-3">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-1">
            <Icon size={12} className="text-primary" /> {k}
          </div>
          <div className="text-lg font-semibold mt-1 tabular-nums">₹ {v}<span className="text-xs text-muted-foreground font-normal">/min</span></div>
        </div>
      ))}
    </div>
  </div>
);

const DocRow = ({ icon: Icon, title, subtitle, image, filename, approved, onToggle, onView, testId }) => {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async (e) => {
    e.stopPropagation();
    if (downloading) return;
    setDownloading(true);
    await downloadDocument(image, filename || "document.jpg");
    setDownloading(false);
  };

  return (
    <div className="rounded-md border border-border bg-secondary/40 p-4 flex items-center gap-4" data-testid={testId}>
      <button
        onClick={onView}
        className="h-14 w-20 rounded overflow-hidden border border-border group relative"
        data-testid={`${testId}-thumb`}
        aria-label={`View ${title}`}
      >
        <img src={image} alt={title} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <Eye size={16} className="text-white" weight="bold" />
        </div>
      </button>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium flex items-center gap-2"><Icon size={14} className="text-primary" /> {title}</div>
        <div className="text-xs text-muted-foreground truncate tabular-nums">{subtitle}</div>
        <div className="mt-2 flex items-center gap-1.5">
          <button
            onClick={onView}
            data-testid={`${testId}-view`}
            className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest px-2 py-1 rounded border border-border hover:border-primary hover:text-primary text-muted-foreground transition-colors"
          >
            <Eye size={11} /> View
          </button>
          <button
            onClick={handleDownload}
            disabled={downloading}
            data-testid={`${testId}-download`}
            className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest px-2 py-1 rounded border border-border hover:border-primary hover:text-primary text-muted-foreground transition-colors disabled:opacity-60"
          >
            <DownloadSimple size={11} /> Download
          </button>
        </div>
      </div>
      <button
        onClick={onToggle}
        data-testid={`${testId}-toggle`}
        className={[
          "inline-flex items-center gap-2 text-[10px] uppercase tracking-widest px-3 py-1.5 rounded border transition-colors",
          approved
            ? "text-emerald-400 border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20"
            : "text-muted-foreground border-border hover:border-primary hover:text-primary",
        ].join(" ")}
      >
        <CheckCircle size={12} weight={approved ? "fill" : "regular"} />
        {approved ? "Approved" : "Approve"}
      </button>
    </div>
  );
};

const RatingsPanel = ({ gurujiId, avg, count }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    axios.get(`${API}/gurujis/${gurujiId}/reviews`)
      .then((r) => setRows(r.data.items))
      .catch(() => toast.error("Failed to load reviews"))
      .finally(() => setLoading(false));
  }, [gurujiId]);

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-primary/40 bg-primary/5 p-4 flex items-center gap-4">
        <div className="text-4xl font-semibold text-primary">{avg}</div>
        <div>
          <div className="flex items-center gap-0.5 text-primary">
            {[1,2,3,4,5].map((i) => <Star key={i} size={14} weight={i <= Math.round(avg) ? "fill" : "regular"} />)}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">Based on {count} user ratings</div>
        </div>
      </div>
      {loading ? <div className="text-sm text-muted-foreground">Loading…</div> : rows.length === 0 ? (
        <div className="text-sm text-muted-foreground">No reviews yet.</div>
      ) : (
        <div className="space-y-2" data-testid="reviews-list">
          {rows.map((r) => (
            <div key={r.id} className="rounded-md border border-border bg-secondary/30 p-3 flex gap-3">
              <img src={r.user_avatar} alt={r.user_name} className="h-9 w-9 rounded-full object-cover border border-border" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-medium truncate">{r.user_name}</div>
                  <div className="flex items-center gap-0.5 text-amber-400 text-xs">
                    {[1,2,3,4,5].map((i) => <Star key={i} size={10} weight={i <= r.rating ? "fill" : "regular"} />)}
                  </div>
                </div>
                <div className="text-xs text-muted-foreground mt-1">{r.message}</div>
                <div className="text-[10px] text-muted-foreground/70 mt-1">{format(new Date(r.at), "d MMM yyyy")}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const OrdersPanel = ({ gurujiId }) => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setLoading(true);
    axios.get(`${API}/gurujis/${gurujiId}/orders`, { params: resolveRangeParams(filter) })
      .then((r) => setRows(r.data.items))
      .catch(() => toast.error("Failed to load orders"))
      .finally(() => setLoading(false));
  }, [gurujiId, filter]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
          <Package size={12} className="text-primary" /> {rows.length} orders
        </div>
        <DateRangeFilter value={filter} onChange={setFilter} />
      </div>
      {loading ? <div className="text-sm text-muted-foreground">Loading…</div> : rows.length === 0 ? (
        <div className="text-sm text-muted-foreground">No orders in this range.</div>
      ) : (
        <div className="space-y-2" data-testid="orders-list">
          {rows.map((o) => (
            <div key={o.id} className="rounded-md border border-border bg-secondary/30 p-3 flex gap-3 items-center">
              <img src={o.product_image} alt={o.product_name} className="h-12 w-12 rounded object-cover border border-border" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{o.product_name}</div>
                <div className="text-[10px] font-mono text-muted-foreground">{o.order_id} • {format(new Date(o.ordered_at), "d MMM yyyy")}</div>
                <div className="text-[10px] text-muted-foreground truncate">{o.address}</div>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <div className="text-sm font-medium tabular-nums">₹ {inr.format(o.amount)}</div>
                <div className="flex items-center gap-1">
                  <span className={["text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded border",
                    o.payment_mode === "PAID" ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                                              : "text-amber-400 border-amber-500/30 bg-amber-500/10"].join(" ")}>
                    {o.payment_mode}
                  </span>
                  <span className={["text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded border",
                    o.status === "Delivered" ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                    : o.status === "Shipped" ? "text-sky-400 border-sky-500/30 bg-sky-500/10"
                    : "text-muted-foreground border-border bg-secondary"].join(" ")}>
                    {o.status}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const ConsultationsPanel = ({ gurujiId, guruji, onPaidDelta, onReload }) => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [kind, setKind] = useState("consultation");
  const [loading, setLoading] = useState(true);
  const [payDialog, setPayDialog] = useState(null);
  const [txId, setTxId] = useState("");
  const [proof, setProof] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const params = { type: typeFilter, ...resolveRangeParams(filter) };
    if (search) params.search = search;
    setLoading(true);
    try {
      const r = await axios.get(`${API}/gurujis/${gurujiId}/consultations`, { params });
      setRows(r.data.items);
      setKind(r.data.kind || "consultation");
    } catch { toast.error("Failed to load history"); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line
  }, [gurujiId, filter, typeFilter, search]);

  const openPay = (row) => { setPayDialog(row); setTxId(""); setProof(null); };
  const confirmPay = async () => {
    if (!txId.trim()) { toast.error("Transaction ID is required"); return; }
    if (!proof?.url)  { toast.error("Payment proof is required"); return; }
    setSaving(true);
    try {
      await axios.post(`${API}/consultations/${payDialog.id}/paid`, { paid: true, transaction_id: txId.trim(), proof_url: proof.url });
      toast.success("Marked paid — synced to Guruji app");
      onPaidDelta?.(payDialog.total_earned ?? payDialog.amount, true);
      setPayDialog(null); setTxId(""); setProof(null);
      load();
      onReload?.();
    } catch (e) { toast.error(e?.response?.data?.detail || "Update failed"); }
    finally { setSaving(false); }
  };
  const revert = async (row) => {
    try {
      await axios.post(`${API}/consultations/${row.id}/paid`, { paid: false });
      toast.success("Reverted to unpaid");
      onPaidDelta?.(row.total_earned ?? row.amount, false);
      load();
      onReload?.();
    } catch { toast.error("Update failed"); }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="text-xs text-muted-foreground">{rows.length} entries</div>
        <div className="flex items-center gap-2 flex-wrap">
          <input
            data-testid="prof-search"
            placeholder="Search…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-secondary/60 border border-border rounded-md h-9 px-3 text-xs outline-none w-36"
          />
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-9 w-52 border-border bg-secondary/60 text-xs" data-testid="prof-type-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="chat">Chat</SelectItem>
              <SelectItem value="call">Call</SelectItem>
              <SelectItem value="video">Video</SelectItem>
              <SelectItem value="referral" data-testid="prof-filter-referral">Earned Through Referral</SelectItem>
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
        </div>
      </div>

      {loading ? <div className="text-sm text-muted-foreground">Loading…</div>
       : rows.length === 0 ? <div className="text-sm text-muted-foreground">No entries for this filter.</div>
       : kind === "referral" ? (
        <div className="space-y-2" data-testid="prof-referral-list">
          {rows.slice(0, 80).map((e) => (
            <div key={e.id} className="rounded-md border border-border bg-secondary/30 p-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-1 gap-x-4 text-xs">
                <div><span className="text-muted-foreground">Date:</span> {format(new Date(e.created_at), "d MMM yyyy")}</div>
                <div><span className="text-muted-foreground">Order:</span> <span className="font-mono">{e.order_ref_id}</span></div>
                <div><span className="text-muted-foreground">User:</span> {e.user_name}</div>
                <div><span className="text-muted-foreground">Product:</span> {e.product_name} <span className="text-muted-foreground">({e.product_id})</span></div>
                <div><span className="text-muted-foreground">Product Amount:</span> ₹ {inr.format(e.product_amount)}</div>
                <div><span className="text-muted-foreground">Coupon:</span> <span className="font-mono">{e.coupon_code}</span></div>
                <div className="text-emerald-400 col-span-2"><span className="text-muted-foreground">10% Commission Earned:</span> ₹ {inr.format(e.earning_amount)}</div>
              </div>
            </div>
          ))}
          <div className="text-[11px] text-muted-foreground text-right pt-1">Payments handled via <b>Referral Withdrawal Request</b> — no mark-paid here.</div>
        </div>
      ) : (
        <div className="space-y-2" data-testid="prof-consultations-list">
          {rows.slice(0, 80).map((r) => {
            const Icon = TYPE_ICON[r.type];
            const totalEarned = r.total_earned ?? r.amount;
            const payable = r.payable ?? Math.round((r.amount || 0) * 0.65);
            return (
              <div key={r.id} className="rounded-md border border-border bg-secondary/30 p-3 flex items-center gap-3">
                <img src={r.user_avatar} alt={r.user_name} className="h-8 w-8 rounded-full object-cover border border-border" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate flex items-center gap-2">
                    {r.user_name}
                    <span className={["inline-flex items-center gap-1 text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded border", TYPE_COLOR[r.type]].join(" ")}>
                      <Icon size={10} weight="bold" /> {r.type}
                    </span>
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {format(new Date(r.started_at), "d MMM yyyy, HH:mm")} • {r.duration_min} min • ₹ {r.per_minute_rate}/min
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-widest">Total Earned</div>
                  <div className="text-sm tabular-nums">₹ {inr.format(totalEarned)}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-widest">Payable 65%</div>
                  <div className="text-sm tabular-nums font-medium text-emerald-400">₹ {inr.format(payable)}</div>
                </div>
                <div className="min-w-[110px] text-right">
                  {r.paid ? (
                    <div className="flex items-center justify-end gap-1">
                      <span className="text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded border text-emerald-400 border-emerald-500/30 bg-emerald-500/10">Paid</span>
                      {r.payment_proof_url ? <a href={r.payment_proof_url} target="_blank" rel="noreferrer" className="text-[10px] px-1.5 py-0.5 rounded border border-border hover:border-primary hover:text-primary inline-flex items-center gap-0.5"><Eye size={9} /> Proof</a> : null}
                      <button onClick={() => revert(r)} className="text-[10px] px-1.5 py-0.5 rounded border border-border hover:border-rose-500/40 hover:text-rose-400"><ArrowCounterClockwise size={9} /></button>
                    </div>
                  ) : (
                    <Button size="sm" onClick={() => openPay(r)} data-testid={`prof-pay-${r.id}`} className="h-7 px-2 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-400 text-xs">
                      <CheckCircle size={11} className="mr-1" weight="bold" /> Mark Paid
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
          {rows.length > 80 ? (
            <div className="text-[10px] text-muted-foreground text-center pt-1">
              Showing 80 of {rows.length} — filter to see more.
            </div>
          ) : null}
        </div>
      )}

      {/* Mark Paid dialog */}
      <Dialog open={!!payDialog} onOpenChange={(v) => !v && setPayDialog(null)}>
        <DialogContent className="bg-card border-border max-w-md" data-testid="prof-pay-dialog">
          <DialogTitle>Mark consultation as Paid</DialogTitle>
          <DialogDescription>Transaction ID and Payment Proof are both required.</DialogDescription>
          {payDialog && (
            <div className="space-y-4 mt-2">
              <div className="rounded-md border border-border bg-secondary/40 p-3 text-sm">
                <div className="flex justify-between"><span>Total Earned</span><span className="tabular-nums">₹ {inr.format(payDialog.total_earned ?? payDialog.amount)}</span></div>
                <div className="flex justify-between mt-1"><span>Payable (65%)</span><span className="tabular-nums font-medium text-emerald-400">₹ {inr.format(payDialog.payable ?? Math.round((payDialog.amount || 0) * 0.65))}</span></div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Transaction ID <span className="text-rose-400">*</span></Label>
                <Input value={txId} onChange={(e) => setTxId(e.target.value)} data-testid="prof-pay-txid" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Payment Proof <span className="text-rose-400">*</span></Label>
                <PaymentProofUploader value={proof} onChange={setProof} testId="prof-pay-proof" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setPayDialog(null)} className="border-border">Cancel</Button>
                <Button onClick={confirmPay} disabled={saving || !txId.trim() || !proof?.url} data-testid="prof-pay-confirm" className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25 disabled:opacity-50">
                  <CheckCircle size={14} className="mr-1.5" weight="bold" /> {saving ? "Saving…" : "Confirm Paid"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

const CouponCard = ({ guruji }) => {
  const c = guruji.coupon;
  if (!c) return null;
  const approvalStatus = c.approval_status || guruji.status;
  return (
    <div className="rounded-md border border-primary/40 bg-primary/5 p-4" data-testid="coupon-card">
      <div className="flex items-start gap-3">
        <div className="h-11 w-11 rounded-md border border-primary/40 bg-primary/10 flex items-center justify-center">
          <Ticket size={22} className="text-primary" weight="duotone" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Auto-generated Referral Code</div>
          <div className="mt-1 flex items-center gap-3 flex-wrap">
            <div className="text-xl font-mono font-semibold tracking-wider text-primary" data-testid="coupon-code">{c.code}</div>
            <span className={["text-[10px] uppercase tracking-widest px-2 py-1 rounded border",
              c.active ? "text-emerald-400 border-emerald-500/40 bg-emerald-500/10"
                       : "text-muted-foreground border-border bg-secondary"].join(" ")}
              data-testid="coupon-status">
              {c.active ? "Active" : "Inactive"}
            </span>
            <span className={["text-[10px] uppercase tracking-widest px-2 py-1 rounded border",
              approvalStatus === "approved"    ? "text-emerald-400 border-emerald-500/40 bg-emerald-500/10"
              : approvalStatus === "blacklisted" ? "text-rose-400 border-rose-500/40 bg-rose-500/10"
              : "text-amber-400 border-amber-500/40 bg-amber-500/10"].join(" ")}>
              {approvalStatus}
            </span>
          </div>
          <div className="text-xs text-muted-foreground mt-2">
            {c.active
              ? "Users can apply this code at checkout — Guruji earns 10% referral commission."
              : approvalStatus === "pending"
                ? "Code becomes active only after Admin approves the Guruji."
                : "Coupon is disabled while the Guruji is blacklisted/rejected."}
          </div>
        </div>
      </div>
    </div>
  );
};

const WalletPanel = ({ guruji }) => (
  <div className="space-y-3" data-testid="wallet-panel">
    <div className="rounded-lg border border-primary/40 bg-primary/5 p-5 tracing-beam" data-testid="wallet-overview-card">
      <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground flex items-center gap-1.5">
        <Wallet size={12} className="text-primary" /> Wallet Overview
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Total Earned</div>
          <div className="text-2xl font-semibold text-primary mt-1">₹ {compactInr(guruji.total_earnings)}</div>
          <div className="text-[10px] text-muted-foreground mt-0.5">100% of consultations</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Payable (65%)</div>
          <div className="text-2xl font-semibold text-emerald-400 mt-1">₹ {compactInr(guruji.payable_total ?? Math.round((guruji.total_earnings || 0) * 0.65))}</div>
          <div className="text-[10px] text-muted-foreground mt-0.5">Guruji share</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Unpaid Payable</div>
          <div className="text-2xl font-semibold text-amber-400 mt-1">₹ {compactInr(guruji.payable_unpaid ?? Math.round((guruji.total_unpaid || 0) * 0.65))}</div>
        </div>
      </div>
    </div>

    <div className="rounded-lg border border-primary/30 bg-primary/5 p-5" data-testid="referral-wallet-card">
      <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground flex items-center gap-1.5">
        <Gift size={12} className="text-primary" /> Earned Through Referral
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Total (10% commission)</div>
          <div className="text-2xl font-semibold text-primary mt-1">₹ {compactInr(guruji.referral_total ?? 0)}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Available</div>
          <div className="text-2xl font-semibold text-amber-400 mt-1">₹ {compactInr(guruji.referral_available ?? 0)}</div>
          <div className="text-[10px] text-muted-foreground mt-0.5">Min withdrawal ₹ 2,000</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Withdrawn</div>
          <div className="text-2xl font-semibold text-emerald-400 mt-1">₹ {compactInr(guruji.referral_withdrawn ?? 0)}</div>
        </div>
      </div>
      <div className="text-[11px] text-muted-foreground mt-3">
        Referral earnings are paid through the <b>Payments &amp; Payouts → Referral Withdrawal Request</b> tab. No per-earning mark-paid here.
      </div>
    </div>

    {guruji.bank_account ? (
      <div className="rounded-lg border border-border bg-card p-5" data-testid="wallet-bank-card">
        <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground mb-3">Bank Details (uploaded during registration)</div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <BankRow k="Bank" v={guruji.bank_name} />
          <BankRow k="Account Holder" v={guruji.bank_holder} />
          <BankRow k="Account No." v={guruji.bank_account} mono />
          <BankRow k="IFSC" v={guruji.bank_ifsc} mono />
          <BankRow k="UPI ID" v={guruji.upi_id} mono />
        </div>
      </div>
    ) : null}
  </div>
);

const BankRow = ({ k, v, mono }) => (
  <div>
    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{k}</div>
    <div className={["text-sm mt-0.5", mono ? "font-mono" : ""].join(" ")}>{v || <span className="text-muted-foreground italic">—</span>}</div>
  </div>
);

export default GurujiProfileSheet;
