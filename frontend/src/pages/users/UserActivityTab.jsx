import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import { resolveRangeParams } from "@/lib/filters";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { MagnifyingGlass, Info, ChatText, Phone, VideoCamera } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const inr = new Intl.NumberFormat("en-IN");
const TYPE_ICON = { chat: ChatText, call: Phone, video: VideoCamera };
const TYPE_COLOR = {
  chat: "text-sky-400 border-sky-500/40 bg-sky-500/10",
  call: "text-emerald-400 border-emerald-500/40 bg-emerald-500/10",
  video: "text-primary border-primary/40 bg-primary/10",
};

const UserActivityTab = ({ onOpenProfile }) => {
  const [filter, setFilter] = useState({ preset: "30d", start_date: null, end_date: null });
  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      axios.get(`${API}/consultations`, { params: { ...resolveRangeParams(filter), type: typeFilter } })
        .then((r) => setRows(r.data.items))
        .catch(() => toast.error("Failed to load"))
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(t);
  }, [filter, typeFilter]);

  const filtered = rows.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return r.user_name?.toLowerCase().includes(q) || String(r.user_phone || "").includes(search);
  });

  return (
    <div className="space-y-4" data-testid="user-activity-tab">
      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between">
        <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-secondary/60 w-full md:w-80">
          <MagnifyingGlass size={16} className="text-muted-foreground" />
          <input
            data-testid="user-activity-search"
            placeholder="Search by name or phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-10 w-36 border-border bg-secondary/60"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="chat">Chat</SelectItem>
              <SelectItem value="call">Call</SelectItem>
              <SelectItem value="video">Video Call</SelectItem>
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
        </div>
      </div>
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {loading ? <div className="p-8 text-sm text-muted-foreground">Loading…</div>
         : filtered.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No consultations.</div>
         : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Guruji</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Duration</th>
                  <th className="px-4 py-3 font-medium">Amount Paid</th>
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium text-right">Info</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.slice(0, 200).map((r) => {
                  const Icon = TYPE_ICON[r.type];
                  return (
                    <tr key={r.id} data-testid={`ua-row-${r.id}`} className="hover:bg-secondary/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <img src={r.user_avatar} alt={r.user_name} className="h-8 w-8 rounded-full object-cover border border-border" />
                          <div className="min-w-0">
                            <div className="font-medium truncate">{r.user_name}</div>
                            <div className="text-[10px] text-muted-foreground tabular-nums">{r.user_phone}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 truncate">{r.guruji_name}</td>
                      <td className="px-4 py-3">
                        <span className={["inline-flex items-center gap-1 text-[10px] uppercase tracking-widest px-2 py-1 rounded border", TYPE_COLOR[r.type]].join(" ")}>
                          <Icon size={11} weight="bold" /> {r.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{r.duration_min} min</td>
                      <td className="px-4 py-3 tabular-nums font-medium">₹ {inr.format(r.amount)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{format(new Date(r.started_at), "d MMM, HH:mm")}</td>
                      <td className="px-4 py-3 text-right">
                        {r.user_id ? (
                          <button
                            onClick={() => onOpenProfile(r.user_id)}
                            data-testid={`ua-info-${r.id}`}
                            className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-primary/40 text-xs"
                          >
                            <Info size={13} className="text-primary" /> Info
                          </button>
                        ) : <span className="text-xs text-muted-foreground">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
         )}
      </div>
    </div>
  );
};

export default UserActivityTab;
