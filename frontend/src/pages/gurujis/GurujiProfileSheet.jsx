import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import DateRangeFilter from "@/components/DateRangeFilter";
import { resolveRangeParams } from "@/lib/filters";
import {
  Star, Phone, IdentificationCard, Certificate, CheckCircle, ChatText,
  VideoCamera, Wallet, Package, Sparkle, Prohibit, ArrowCounterClockwise,
  Eye, DownloadSimple, X as XIcon,
} from "@phosphor-icons/react";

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
                <ConsultationsPanel gurujiId={gurujiId} onPaidDelta={applyPaidDelta} />
              </TabsContent>

              <TabsContent value="wallet" className="mt-4">
                <WalletPanel guruji={guruji} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </SheetContent>

      <Dialog open={!!preview} onOpenChange={(v) => !v && setPreview(null)}>
        <DialogContent
          className="bg-card border-border max-w-5xl w-[95vw] p-0 overflow-hidden"
          data-testid="doc-fullscreen"
        >
          <DialogHeader className="p-4 border-b border-border">
            <DialogTitle className="flex items-center gap-2 text-base">
              <Eye size={16} className="text-primary" weight="duotone" /> {preview?.title}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Full-resolution document view. Right-click the image or use Download to save.
            </DialogDescription>
          </DialogHeader>
          {preview?.url ? (
            <div className="relative bg-black">
              <img
                src={preview.url}
                alt="document"
                className="w-full max-h-[80vh] object-contain bg-[#0b0b0d]"
                data-testid="doc-fullscreen-img"
              />
              <a
                href={preview.url}
                download={preview.filename || "document.jpg"}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="doc-fullscreen-download"
                className="absolute top-3 right-3 inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-primary text-primary-foreground text-xs uppercase tracking-widest hover:bg-primary/90 transition-colors"
              >
                <DownloadSimple size={13} weight="bold" /> Download
              </a>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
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
  const download = async (e) => {
    e.stopPropagation();
    try {
      const res = await fetch(image, { mode: "cors" });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || "document.jpg";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Download started");
    } catch {
      // fallback — open in new tab
      window.open(image, "_blank");
      toast.info("Opened in new tab");
    }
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
            onClick={download}
            data-testid={`${testId}-download`}
            className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest px-2 py-1 rounded border border-border hover:border-primary hover:text-primary text-muted-foreground transition-colors"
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

const ConsultationsPanel = ({ gurujiId, onPaidDelta }) => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [typeFilter, setTypeFilter] = useState("all");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const params = { type: typeFilter, ...resolveRangeParams(filter) };
    setLoading(true);
    try {
      const r = await axios.get(`${API}/gurujis/${gurujiId}/consultations`, { params });
      setRows(r.data.items);
    } catch { toast.error("Failed to load history"); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [gurujiId, filter, typeFilter]);

  const togglePaid = async (row, next) => {
    setRows((prev) => prev.map((x) => x.id === row.id ? { ...x, paid: next } : x));
    try {
      await axios.post(`${API}/consultations/${row.id}/paid`, { paid: next });
      toast.success(`Marked ${next ? "paid" : "unpaid"}`);
      onPaidDelta?.(row.amount, next);
    } catch {
      setRows((prev) => prev.map((x) => x.id === row.id ? { ...x, paid: !next } : x));
      toast.error("Update failed");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs text-muted-foreground">{rows.length} entries</div>
        <div className="flex items-center gap-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-9 w-32 border-border bg-secondary/60 text-xs" data-testid="prof-type-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="chat">Chat</SelectItem>
              <SelectItem value="call">Call</SelectItem>
              <SelectItem value="video">Video</SelectItem>
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
        </div>
      </div>
      {loading ? <div className="text-sm text-muted-foreground">Loading…</div> : rows.length === 0 ? (
        <div className="text-sm text-muted-foreground">No consultations for this filter.</div>
      ) : (
        <div className="space-y-2" data-testid="prof-consultations-list">
          {rows.slice(0, 80).map((r) => {
            const Icon = TYPE_ICON[r.type];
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
                <div className="text-sm tabular-nums font-medium">₹ {inr.format(r.amount)}</div>
                <div className="flex items-center gap-2">
                  <Switch checked={!!r.paid} onCheckedChange={(v) => togglePaid(r, v)} data-testid={`prof-paid-${r.id}`} />
                  <span className={["text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded border w-14 text-center",
                    r.paid ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                           : "text-amber-400  border-amber-500/30  bg-amber-500/10"].join(" ")}>
                    {r.paid ? "Paid" : "Unpaid"}
                  </span>
                </div>
              </div>
            );
          })}
          {rows.length > 80 ? (
            <div className="text-[10px] text-muted-foreground text-center pt-1">
              Showing 80 of {rows.length} — filter by date/type to see more.
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};

const WalletPanel = ({ guruji }) => (
  <div className="space-y-3" data-testid="wallet-panel">
    <div className="rounded-lg border border-primary/40 bg-primary/5 p-5 tracing-beam">
      <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground flex items-center gap-1.5">
        <Wallet size={12} className="text-primary" /> Wallet Overview
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Total Earnings</div>
          <div className="text-2xl font-semibold text-primary mt-1">₹ {compactInr(guruji.total_earnings)}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Paid Out</div>
          <div className="text-2xl font-semibold text-emerald-400 mt-1">₹ {compactInr(guruji.total_paid)}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Payable (Unpaid)</div>
          <div className="text-2xl font-semibold text-amber-400 mt-1">₹ {compactInr(guruji.total_unpaid)}</div>
        </div>
      </div>
    </div>
    <div className="text-xs text-muted-foreground p-3 rounded-md border border-border bg-secondary/40">
      Toggling paid/unpaid in the History tab or the Activity screen instantly updates these numbers and mirrors
      into the Guruji app wallet.
    </div>
  </div>
);

export default GurujiProfileSheet;
