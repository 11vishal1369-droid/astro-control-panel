import { useState, useEffect } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import DateRangeFilter from "@/components/DateRangeFilter";
import { resolveRangeParams } from "@/lib/filters";
import { generateKundliPdf } from "@/lib/kundliPdf";
import {
  Phone, EnvelopeSimple, Sparkle, ChatText, VideoCamera, Package, Wallet,
  DownloadSimple, MoonStars, Users as UsersIcon,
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
  chat: "text-sky-400 border-sky-500/40 bg-sky-500/10",
  call: "text-emerald-400 border-emerald-500/40 bg-emerald-500/10",
  video: "text-primary border-primary/40 bg-primary/10",
};

const UserProfileSheet = ({ userId, onClose }) => {
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (!userId) { setUser(null); return; }
    axios.get(`${API}/users/${userId}`).then((r) => setUser(r.data)).catch(() => toast.error("Failed to load user"));
  }, [userId]);

  return (
    <Sheet open={!!userId} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-2xl bg-card border-border p-0 overflow-y-auto" data-testid="user-profile-sheet">
        <SheetTitle className="sr-only">{user?.name ? `User Profile — ${user.name}` : "User Profile"}</SheetTitle>
        <SheetDescription className="sr-only">User profile with kundlis, consultations, orders and wallet.</SheetDescription>
        {!user ? <div className="p-8 text-sm text-muted-foreground">Loading…</div> : (
          <>
            <SheetHeader className="p-6 border-b border-border">
              <div className="flex items-center gap-4">
                <img src={user.photo} alt={user.name} className="h-16 w-16 rounded-full object-cover border border-primary/40" />
                <div className="text-left min-w-0">
                  <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">User Profile</div>
                  <div className="text-2xl tracking-tight font-semibold text-foreground" data-testid="user-profile-name">{user.name}</div>
                  <div className="text-xs text-muted-foreground truncate flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
                    <span className="inline-flex items-center gap-1"><Phone size={11} /> {user.phone}</span>
                    <span className="inline-flex items-center gap-1"><EnvelopeSimple size={11} /> {user.email}</span>
                    <span className="inline-flex items-center gap-1"><UsersIcon size={11} /> Joined {format(new Date(user.registered_at), "d MMM yyyy")}</span>
                  </div>
                </div>
              </div>
            </SheetHeader>

            <Tabs defaultValue="kundli" className="p-6">
              <TabsList className="bg-secondary/60 border border-border w-full grid grid-cols-4 h-10 p-1">
                <TabsTrigger value="kundli"    data-testid="up-tab-kundli"   className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">Kundli</TabsTrigger>
                <TabsTrigger value="activity"  data-testid="up-tab-activity" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">Activity</TabsTrigger>
                <TabsTrigger value="ecommerce" data-testid="up-tab-ecom"     className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">E-Commerce</TabsTrigger>
                <TabsTrigger value="wallet"    data-testid="up-tab-wallet"   className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">Wallet</TabsTrigger>
              </TabsList>

              <TabsContent value="kundli" className="mt-4"><KundliPanel userId={userId} /></TabsContent>
              <TabsContent value="activity" className="mt-4"><ActivityPanel userId={userId} /></TabsContent>
              <TabsContent value="ecommerce" className="mt-4"><EcomPanel userId={userId} /></TabsContent>
              <TabsContent value="wallet" className="mt-4"><WalletPanel userId={userId} balance={user.wallet_balance} /></TabsContent>
            </Tabs>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};

const KundliPanel = ({ userId }) => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [typeFilter, setTypeFilter] = useState("all");
  const [rows, setRows] = useState([]);
  useEffect(() => {
    axios.get(`${API}/users/${userId}/kundlis`, { params: { ...resolveRangeParams(filter), kundli_type: typeFilter } })
      .then((r) => setRows(r.data.items)).catch(() => {});
  }, [userId, filter, typeFilter]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs text-muted-foreground">{rows.length} kundlis</div>
        <div className="flex items-center gap-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-9 w-40 border-border bg-secondary/60 text-xs" data-testid="up-kundli-type"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="kundli">Kundli</SelectItem>
              <SelectItem value="matching">Kundli Matching</SelectItem>
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
        </div>
      </div>
      {rows.length === 0 ? <div className="text-sm text-muted-foreground">No kundlis in this range.</div> : (
        <div className="space-y-2" data-testid="up-kundli-list">
          {rows.map((k) => <KundliCard key={k.id} kundli={k} />)}
        </div>
      )}
    </div>
  );
};

export const KundliCard = ({ kundli }) => {
  const isMatch = kundli.type === "matching";
  return (
    <div className="rounded-md border border-border bg-secondary/30 p-4" data-testid={`kundli-card-${kundli.id}`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest px-2 py-1 rounded border border-primary/40 bg-primary/10 text-primary">
            <MoonStars size={11} weight="duotone" /> {isMatch ? "Kundli Matching" : "Kundli"}
          </span>
          <span className="text-xs text-muted-foreground">{format(new Date(kundli.created_at), "d MMM yyyy, HH:mm")}</span>
        </div>
        <button
          data-testid={`kundli-pdf-${kundli.id}`}
          onClick={() => generateKundliPdf(kundli)}
          className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest px-2 py-1 rounded border border-primary/40 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <DownloadSimple size={11} weight="bold" /> Download PDF
        </button>
      </div>
      {isMatch ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <PersonBlock title="Groom (Male)" p={kundli.male} />
          <PersonBlock title="Bride (Female)" p={kundli.female} />
        </div>
      ) : (
        <PersonBlock title="Chart" p={kundli.person} />
      )}
    </div>
  );
};

const PersonBlock = ({ title, p }) => (
  <div className="rounded border border-border bg-background/30 p-3">
    <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">{title}</div>
    <dl className="space-y-1 text-sm">
      <Row k="Name" v={p?.name} />
      <Row k="Date of Birth" v={p?.dob} />
      <Row k="Birth Time" v={p?.birth_time} />
      <Row k="Birth City" v={p?.birth_city} />
    </dl>
  </div>
);
const Row = ({ k, v }) => (
  <div className="flex justify-between gap-2 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="tabular-nums">{v}</dd></div>
);

const ActivityPanel = ({ userId }) => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [typeFilter, setTypeFilter] = useState("all");
  const [rows, setRows] = useState([]);
  useEffect(() => {
    axios.get(`${API}/users/${userId}/consultations`, { params: { ...resolveRangeParams(filter), type: typeFilter } })
      .then((r) => setRows(r.data.items)).catch(() => {});
  }, [userId, filter, typeFilter]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs text-muted-foreground">{rows.length} consultations</div>
        <div className="flex items-center gap-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-9 w-32 border-border bg-secondary/60 text-xs"><SelectValue /></SelectTrigger>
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
      {rows.length === 0 ? <div className="text-sm text-muted-foreground">No consultations.</div> : (
        <div className="space-y-2">
          {rows.slice(0, 80).map((r) => {
            const Icon = TYPE_ICON[r.type];
            return (
              <div key={r.id} className="rounded-md border border-border bg-secondary/30 p-3 flex items-center gap-3">
                <img src={r.guruji_photo} alt={r.guruji_name} className="h-8 w-8 rounded-full object-cover border border-border" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate flex items-center gap-2">
                    {r.guruji_name}
                    <span className={["inline-flex items-center gap-1 text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded border", TYPE_COLOR[r.type]].join(" ")}>
                      <Icon size={10} weight="bold" /> {r.type}
                    </span>
                  </div>
                  <div className="text-[10px] text-muted-foreground">{format(new Date(r.started_at), "d MMM yyyy, HH:mm")} • {r.duration_min} min</div>
                </div>
                <div className="text-sm tabular-nums font-medium">₹ {inr.format(r.amount)}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const EcomPanel = ({ userId }) => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [rows, setRows] = useState([]);
  useEffect(() => {
    axios.get(`${API}/users/${userId}/orders`, { params: resolveRangeParams(filter) })
      .then((r) => setRows(r.data.items)).catch(() => {});
  }, [userId, filter]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs text-muted-foreground inline-flex items-center gap-1.5"><Package size={12} className="text-primary" /> {rows.length} orders</div>
        <DateRangeFilter value={filter} onChange={setFilter} />
      </div>
      {rows.length === 0 ? <div className="text-sm text-muted-foreground">No orders.</div> : (
        <div className="space-y-2">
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
                                              : "text-amber-400 border-amber-500/30 bg-amber-500/10"].join(" ")}>{o.payment_mode}</span>
                  <span className={["text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded border",
                    o.status === "Delivered" ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                    : o.status === "Shipped" ? "text-sky-400 border-sky-500/30 bg-sky-500/10"
                    : "text-muted-foreground border-border bg-secondary"].join(" ")}>{o.status}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const WalletPanel = ({ userId, balance }) => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [typeFilter, setTypeFilter] = useState("all");
  const [data, setData] = useState({ items: [], total_spent: 0 });
  useEffect(() => {
    axios.get(`${API}/users/${userId}/wallet`, { params: { ...resolveRangeParams(filter), type: typeFilter } })
      .then((r) => setData(r.data)).catch(() => {});
  }, [userId, filter, typeFilter]);

  return (
    <div className="space-y-3" data-testid="up-wallet">
      <div className="rounded-lg border border-primary/40 bg-primary/5 p-5">
        <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground inline-flex items-center gap-1.5"><Wallet size={12} className="text-primary" /> Wallet Overview</div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Balance</div>
            <div className="text-2xl font-semibold text-primary mt-1">₹ {inr.format(balance ?? 0)}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Total Spent</div>
            <div className="text-2xl font-semibold mt-1">₹ {compactInr(data.total_spent)}</div>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between">
        <div className="text-xs text-muted-foreground">{data.items?.length ?? 0} transactions</div>
        <div className="flex items-center gap-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-9 w-32 border-border bg-secondary/60 text-xs"><SelectValue /></SelectTrigger>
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
      <div className="space-y-2">
        {(data.items ?? []).slice(0, 80).map((t) => (
          <div key={t.id} className="rounded-md border border-border bg-secondary/30 p-3 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <div className="text-sm truncate">{t.reason}</div>
              <div className="text-[10px] text-muted-foreground">{format(new Date(t.at), "d MMM yyyy, HH:mm")}</div>
            </div>
            <div className="text-sm tabular-nums text-rose-400">– ₹ {inr.format(t.amount)}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default UserProfileSheet;
