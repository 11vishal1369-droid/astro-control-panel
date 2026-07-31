import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  UsersThree, Sparkle, ChatCircleDots, CurrencyInr, Warning, TrendUp, Star,
} from "@phosphor-icons/react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  BarChart, Bar, Cell,
} from "recharts";
import KPICard from "@/components/KPICard";
import DateRangeFilter from "@/components/DateRangeFilter";
import { toast } from "sonner";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const inr = new Intl.NumberFormat("en-IN");
const compactInr = (n) => {
  if (n >= 1_00_00_000) return `${(n / 1_00_00_000).toFixed(2)} Cr`;
  if (n >= 1_00_000)    return `${(n / 1_00_000).toFixed(2)} L`;
  if (n >= 1_000)       return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
};

const STATUS_STYLES = {
  Completed: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  Ongoing:   "text-primary border-primary/40 bg-primary/10",
  Refunded:  "text-rose-400 border-rose-500/30 bg-rose-500/10",
  Online:    "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  Consult:   "text-primary border-primary/40 bg-primary/10",
  Offline:   "text-muted-foreground border-border bg-secondary",
};

const CHART_COLORS = ["#FF6B00", "#FF9533", "#FFB366", "#2DD4BF", "#A78BFA"];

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
        const res = await axios.get(`${API}/dashboard`, { params });
        if (!cancel) setData(res.data);
      } catch (e) {
        console.error(e);
        toast.error("Failed to load dashboard");
      } finally {
        if (!cancel) setLoading(false);
      }
    };
    fetchData();
    return () => { cancel = true; };
  }, [filter]);

  const trend = data?.trend ?? [];
  const totals = data?.totals ?? { deltas: {} };
  const deltas = totals.deltas ?? {};

  const isAllTime = filter.preset === "all_time" || (!filter.preset && !filter.start_date);

  const chartData = useMemo(() => {
    const t = data?.trend ?? [];
    return t.map((r) => ({
      date: r.date,
      Earnings: r.earnings,
      Consultations: r.consultations,
      Users: r.new_users,
    }));
  }, [data]);

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      {/* Header row */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Overview</div>
          <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">
            Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            A live pulse of your platform — users, gurujis, consultations, earnings & complaints.
            <span className="ml-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-border bg-secondary/60 text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" /> {data?.range_label ?? "All Time"}
            </span>
          </p>
        </div>
        <DateRangeFilter value={filter} onChange={setFilter} />
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KPICard
          testId="kpi-total-users"
          label="Total Users"
          value={inr.format(totals.users ?? 0)}
          delta={isAllTime ? null : deltas.users}
          icon={UsersThree}
        />
        <KPICard
          testId="kpi-total-gurujis"
          label="Total Gurujis"
          value={inr.format(totals.gurujis ?? 0)}
          delta={isAllTime ? null : deltas.gurujis}
          icon={Sparkle}
        />
        <KPICard
          testId="kpi-total-consultations"
          label="Total Consultations"
          value={inr.format(totals.consultations ?? 0)}
          delta={isAllTime ? null : deltas.consultations}
          icon={ChatCircleDots}
        />
        <KPICard
          testId="kpi-total-earnings"
          label="Total Earnings"
          value={compactInr(totals.earnings ?? 0)}
          delta={isAllTime ? null : deltas.earnings}
          icon={CurrencyInr}
          currency
          accent
        />
        <KPICard
          testId="kpi-total-complaints"
          label="Total Complaints"
          value={inr.format(totals.complaints ?? 0)}
          delta={isAllTime ? null : deltas.complaints}
          icon={Warning}
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Earnings & consultations */}
        <div className="lg:col-span-3 rounded-lg border border-border bg-card p-6" data-testid="chart-earnings">
          <div className="flex items-start justify-between mb-4">
            <div>
              <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Trend</div>
              <h2 className="text-lg font-medium mt-1">Earnings & Consultations</h2>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-primary" /> Earnings (₹)
              </span>
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-teal-400" /> Consultations
              </span>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="gEarn" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF6B00" stopOpacity={0.5}/>
                    <stop offset="95%" stopColor="#FF6B00" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="gCons" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2DD4BF" stopOpacity={0.35}/>
                    <stop offset="95%" stopColor="#2DD4BF" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="hsl(var(--muted-foreground))"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => new Date(v).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
                  minTickGap={30}
                />
                <YAxis
                  yAxisId="left"
                  stroke="hsl(var(--muted-foreground))"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => compactInr(v)}
                  width={60}
                />
                <YAxis yAxisId="right" orientation="right" stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 11 }} width={40} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(240 6% 6%)",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  labelFormatter={(v) => new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  formatter={(v, n) => (n === "Earnings" ? [`₹ ${inr.format(v)}`, n] : [inr.format(v), n])}
                />
                <Area yAxisId="left"  type="monotone" dataKey="Earnings"      stroke="#FF6B00" strokeWidth={2} fill="url(#gEarn)" />
                <Area yAxisId="right" type="monotone" dataKey="Consultations" stroke="#2DD4BF" strokeWidth={2} fill="url(#gCons)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Topic split */}
        <div className="lg:col-span-2 rounded-lg border border-border bg-card p-6" data-testid="chart-topics">
          <div className="mb-4">
            <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Distribution</div>
            <h2 className="text-lg font-medium mt-1">Consultations by Topic</h2>
          </div>
          <div className="h-72 space-y-4 pt-2">
            {(data?.topic_split ?? []).map((row, i) => {
              const color = CHART_COLORS[i % CHART_COLORS.length];
              return (
                <div key={row.topic} data-testid={`topic-row-${row.topic.toLowerCase()}`}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
                      <span>{row.topic}</span>
                    </div>
                    <span className="tabular-nums text-muted-foreground">{row.value}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-500 ease-out"
                      style={{ width: `${row.value * 2.5}%`, background: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* New users bar + Top gurujis */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-2 rounded-lg border border-border bg-card p-6" data-testid="chart-users">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Acquisition</div>
              <h2 className="text-lg font-medium mt-1">New Users</h2>
            </div>
            <TrendUp size={18} className="text-primary" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData.slice(-14)} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="hsl(var(--muted-foreground))"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                  minTickGap={10}
                />
                <YAxis stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(240 6% 6%)",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  cursor={{ fill: "hsl(var(--secondary))" }}
                />
                <Bar dataKey="Users" fill="#FF6B00" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-3 rounded-lg border border-border bg-card p-6" data-testid="top-gurujis">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Leaderboard</div>
              <h2 className="text-lg font-medium mt-1">Top Gurujis</h2>
            </div>
            <span className="text-xs text-muted-foreground">By earnings</span>
          </div>
          <div className="divide-y divide-border">
            {(data?.top_gurujis ?? []).map((g, i) => (
              <div key={g.name} className="py-3 flex items-center gap-4">
                <div className="text-sm w-6 text-muted-foreground">{String(i + 1).padStart(2, "0")}</div>
                <div className="h-9 w-9 rounded-full bg-secondary border border-border overflow-hidden flex items-center justify-center text-sm font-medium">
                  {g.name.split(" ").map((s) => s[0]).slice(0, 2).join("")}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{g.name}</div>
                  <div className="text-xs text-muted-foreground truncate">{g.specialty} • {g.consultations} consults</div>
                </div>
                <div className="flex items-center gap-1 text-xs text-amber-400">
                  <Star size={12} weight="fill" /> {g.rating}
                </div>
                <div className="text-sm font-medium tabular-nums w-24 text-right">₹ {compactInr(g.earnings)}</div>
                <span
                  className={[
                    "text-[10px] uppercase tracking-widest px-2 py-1 rounded border w-20 text-center",
                    STATUS_STYLES[g.status] ?? STATUS_STYLES.Offline,
                  ].join(" ")}
                >
                  {g.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent consultations */}
      <div className="rounded-lg border border-border bg-card overflow-hidden" data-testid="recent-consultations">
        <div className="p-6 flex items-center justify-between border-b border-border">
          <div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Live feed</div>
            <h2 className="text-lg font-medium mt-1">Recent Consultations</h2>
          </div>
          <span className="text-xs text-muted-foreground">{(data?.recent_consultations ?? []).length} events</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground bg-secondary/40">
              <tr className="text-left">
                <th className="px-6 py-3 font-medium">ID</th>
                <th className="px-6 py-3 font-medium">User</th>
                <th className="px-6 py-3 font-medium">Guruji</th>
                <th className="px-6 py-3 font-medium">Topic</th>
                <th className="px-6 py-3 font-medium">Duration</th>
                <th className="px-6 py-3 font-medium">Amount</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium text-right">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(data?.recent_consultations ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-secondary/40 transition-colors">
                  <td className="px-6 py-3 font-mono text-xs text-muted-foreground">{r.id}</td>
                  <td className="px-6 py-3">{r.user}</td>
                  <td className="px-6 py-3">{r.guruji}</td>
                  <td className="px-6 py-3 text-muted-foreground">{r.topic}</td>
                  <td className="px-6 py-3 tabular-nums">{r.duration_min} min</td>
                  <td className="px-6 py-3 tabular-nums">₹ {inr.format(r.amount)}</td>
                  <td className="px-6 py-3">
                    <span
                      className={[
                        "text-[10px] uppercase tracking-widest px-2 py-1 rounded border",
                        STATUS_STYLES[r.status] ?? STATUS_STYLES.Offline,
                      ].join(" ")}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-right text-muted-foreground">{r.at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {loading && (
        <div className="fixed bottom-6 right-6 text-xs text-muted-foreground bg-secondary border border-border rounded px-3 py-1.5">
          Loading…
        </div>
      )}
    </div>
  );
};

export default Dashboard;
