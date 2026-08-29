import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import {
  UsersThree, Sparkle, ChatCircleDots, CurrencyInr, Warning, TrendUp,
  ShoppingBagOpen, Package, Wallet, Bell, LifebuoyIcon,
} from "@phosphor-icons/react";
import KPICard from "@/components/KPICard";
import DateRangeFilter from "@/components/DateRangeFilter";
import { toast } from "sonner";

const inr = new Intl.NumberFormat("en-IN");
const compactInr = (n) => {
  if (n >= 1_00_00_000) return `${(n / 1_00_00_000).toFixed(2)} Cr`;
  if (n >= 1_00_000)    return `${(n / 1_00_000).toFixed(2)} L`;
  if (n >= 1_000)       return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
};

const ICONS = {
  users: UsersThree, gurujis: Sparkle, sessions: ChatCircleDots,
  orders: ShoppingBagOpen, products: Package, wallet_txns: Wallet,
  support: LifebuoyIcon, notifications: Bell, earnings: CurrencyInr,
};

const Dashboard = () => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancel = false;
    const fetchData = async () => {
      setLoading(true);
      try {
        const params = {};
        if (filter.preset) params.preset = filter.preset;
        if (filter.start_date) params.start_date = filter.start_date;
        if (filter.end_date) params.end_date = filter.end_date;
        const res = await api.get("/dashboard", { params });
        if (!cancel) setData(res.data);
      } catch (e) {
        console.error(e);
        if (!cancel) toast.error(e?.response?.data?.detail || "Failed to load dashboard");
      } finally {
        if (!cancel) setLoading(false);
      }
    };
    fetchData();
    return () => { cancel = true; };
  }, [filter]);

  const kpis = data?.kpis || [];
  const empty = !!data?.empty_state;

  return (
    <div className="space-y-8" data-testid="dashboard-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Overview</div>
          <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-2xl">Live metrics from Firebase — Firestore project <code className="text-foreground">astrology-app-91739</code>.</p>
        </div>
        <DateRangeFilter value={filter} onChange={setFilter} />
      </div>

      {empty && !loading && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 flex items-start gap-3" data-testid="dashboard-empty-hint">
          <Warning size={18} className="text-amber-400 flex-shrink-0 mt-0.5" weight="duotone" />
          <div className="text-sm">
            <div className="font-medium text-foreground">Your Firestore collections are empty.</div>
            <div className="text-muted-foreground text-xs mt-0.5">
              Once your User App / Guruji App start writing documents to <code>users</code>, <code>gurujis</code>, <code>orders</code>, <code>products</code>, <code>sessions</code>, <code>wallet transactions</code>, <code>Support</code> and <code>Notifications</code>, the numbers here will update automatically.
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4" data-testid="kpi-grid">
        {loading ? (
          Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="rounded-lg border border-border bg-card p-4 h-[104px] animate-pulse" />
          ))
        ) : (
          kpis.map((k) => {
            const Icon = ICONS[k.key] || Sparkle;
            const displayValue = k.key === "earnings"
              ? `₹ ${compactInr(k.value)}`
              : inr.format(k.value);
            return (
              <KPICard
                key={k.key}
                label={k.label}
                value={displayValue}
                icon={<Icon size={16} weight="duotone" className="text-primary" />}
                testId={`kpi-${k.key}`}
              />
            );
          })
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-lg border border-border bg-card p-5 lg:col-span-2" data-testid="dashboard-earnings-card">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Earnings</div>
              <div className="text-lg font-semibold">Total wallet volume</div>
            </div>
            <TrendUp size={16} className="text-primary" />
          </div>
          <div className="h-[220px] flex items-center justify-center text-sm text-muted-foreground">
            {empty
              ? "No wallet transactions yet — chart will populate as data comes in."
              : `Total: ₹ ${compactInr(kpis.find(k => k.key === "earnings")?.value || 0)} across ${inr.format(kpis.find(k => k.key === "wallet_txns")?.value || 0)} transactions`}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-5" data-testid="dashboard-support-card">
          <div className="flex items-center gap-2 mb-3">
            <LifebuoyIcon size={16} className="text-primary" />
            <div className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Support</div>
          </div>
          <div className="text-3xl font-semibold tabular-nums">{inr.format(kpis.find(k => k.key === "support")?.value || 0)}</div>
          <div className="text-xs text-muted-foreground mt-1">Total support tickets</div>
          <div className="mt-4 rounded-md border border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
            {empty ? "No tickets yet — new tickets will appear here." : "Head to Support & Help to reply and close."}
          </div>
        </div>
      </div>

      <div className="text-[11px] text-muted-foreground">
        Last refreshed: {data?.generated_at ? new Date(data.generated_at).toLocaleString() : "—"}
      </div>
    </div>
  );
};

export default Dashboard;
