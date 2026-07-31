import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import { Switch } from "@/components/ui/switch";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Info, ChatText, Phone, VideoCamera } from "@phosphor-icons/react";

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
  const [data, setData] = useState({ items: [], totals: { total: 0, amount: 0, paid: 0, unpaid: 0 } });
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = { type: typeFilter };
      if (filter.preset) params.preset = filter.preset;
      if (filter.start_date && filter.end_date) {
        params.start_date = filter.start_date;
        params.end_date = filter.end_date;
        delete params.preset;
      }
      // /consultations doesn't accept preset — translate presets locally
      if (params.preset) {
        const today = new Date();
        const toISO = (d) => d.toISOString().slice(0, 10);
        if (params.preset !== "all_time") {
          const days = { today: 0, "7d": 6, "30d": 29, "90d": 89 }[params.preset];
          const s = new Date(today); s.setDate(today.getDate() - days);
          params.start_date = toISO(s);
          params.end_date = toISO(today);
        }
        delete params.preset;
      }
      const res = await axios.get(`${API}/consultations`, { params });
      setData(res.data);
    } catch {
      toast.error("Failed to load consultations");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); /* eslint-disable-next-line */ }, [filter, typeFilter]);

  const togglePaid = async (row, next) => {
    const prev = data.items;
    setData((d) => ({
      ...d,
      items: d.items.map((x) => (x.id === row.id ? { ...x, paid: next } : x)),
      totals: {
        ...d.totals,
        paid:   d.totals.paid   + (next ? row.amount : -row.amount),
        unpaid: d.totals.unpaid + (next ? -row.amount : row.amount),
      },
    }));
    try {
      await axios.post(`${API}/consultations/${row.id}/paid`, { paid: next });
      toast.success(`Marked ${next ? "paid" : "unpaid"} — reflected in Guruji app wallet`);
    } catch {
      setData((d) => ({ ...d, items: prev }));
      toast.error("Update failed");
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <SummaryPill label="Consultations" value={inr.format(data.totals.total)} testId="sum-total" />
        <SummaryPill label="Total Payable" value={`₹ ${compactInr(data.totals.amount)}`} testId="sum-amount" />
        <SummaryPill label="Paid" value={`₹ ${compactInr(data.totals.paid)}`} tone="good" testId="sum-paid" />
        <SummaryPill label="Unpaid" value={`₹ ${compactInr(data.totals.unpaid)}`} tone="warn" testId="sum-unpaid" />
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between">
        <div className="text-sm text-muted-foreground">
          Only approved gurujis are shown. Toggle paid/unpaid to sync with the Guruji app wallet.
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
                  <th className="px-4 py-3 font-medium">Rate/min</th>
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
                      <td className="px-4 py-3 tabular-nums font-medium">₹ {inr.format(r.amount)}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {format(new Date(r.started_at), "d MMM, HH:mm")}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={!!r.paid}
                            onCheckedChange={(v) => togglePaid(r, v)}
                            data-testid={`paid-switch-${r.id}`}
                          />
                          <span className={[
                            "text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded border",
                            r.paid ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                                   : "text-amber-400  border-amber-500/30  bg-amber-500/10",
                          ].join(" ")}>
                            {r.paid ? "Paid" : "Unpaid"}
                          </span>
                        </div>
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
    </div>
  );
};

const SummaryPill = ({ label, value, tone, testId }) => {
  const toneClass = tone === "good"
    ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
    : tone === "warn"
    ? "text-amber-400 border-amber-500/30 bg-amber-500/10"
    : "";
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
