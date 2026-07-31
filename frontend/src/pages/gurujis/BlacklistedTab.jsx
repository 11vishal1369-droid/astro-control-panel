import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import { Info, Prohibit, ArrowCounterClockwise } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const inr = new Intl.NumberFormat("en-IN");
const compactInr = (n) => {
  if (n >= 1_00_00_000) return `${(n / 1_00_00_000).toFixed(2)} Cr`;
  if (n >= 1_00_000)    return `${(n / 1_00_000).toFixed(2)} L`;
  if (n >= 1_000)       return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
};

const BlacklistedTab = ({ onOpenProfile, refreshSignal }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchList = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API}/gurujis/blacklisted`);
      setItems(res.data.items);
    } catch {
      toast.error("Failed to load blacklisted gurujis");
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchList(); }, [refreshSignal]);

  const restore = async (g) => {
    try {
      await axios.post(`${API}/gurujis/${g.id}/unblacklist`);
      toast.success(`${g.name} restored — app access re-enabled`);
      setItems((prev) => prev.filter((x) => x.id !== g.id));
    } catch { toast.error("Restore failed"); }
  };

  return (
    <div className="space-y-4" data-testid="blacklisted-tab">
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-rose-500/40 bg-rose-500/10 text-rose-400 text-xs">
            <Prohibit size={12} weight="bold" /> {items.length} blacklisted
          </span>
          Blacklisted gurujis are barred from signing in to the Guruji app and don't appear in Activity.
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden" data-testid="blacklisted-list">
        {loading ? (
          <div className="p-8 text-sm text-muted-foreground">Loading…</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-sm text-muted-foreground">
            No blacklisted gurujis. Open any approved guruji's profile and press <span className="text-rose-400">Blacklist Guruji</span> to bar them from the app.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-6 py-3 font-medium">Guruji</th>
                  <th className="px-6 py-3 font-medium">Phone</th>
                  <th className="px-6 py-3 font-medium">Consultations</th>
                  <th className="px-6 py-3 font-medium">Earnings</th>
                  <th className="px-6 py-3 font-medium">Blacklisted On</th>
                  <th className="px-6 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((g) => (
                  <tr key={g.id} data-testid={`blacklisted-row-${g.id}`} className="hover:bg-secondary/40">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="relative">
                          <img src={g.photo} alt={g.name} className="h-10 w-10 rounded-full object-cover border border-rose-500/40 grayscale" />
                          <span className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-rose-500/90 border border-background flex items-center justify-center">
                            <Prohibit size={9} className="text-white" weight="bold" />
                          </span>
                        </div>
                        <div>
                          <div className="font-medium">{g.name}</div>
                          <div className="text-xs text-muted-foreground">{g.specialty}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 tabular-nums">{g.phone}</td>
                    <td className="px-6 py-4 tabular-nums">{inr.format(g.total_consultations)}</td>
                    <td className="px-6 py-4 tabular-nums">₹ {compactInr(g.total_earnings)}</td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {g.blacklisted_at ? format(new Date(g.blacklisted_at), "d MMM yyyy, HH:mm") : "—"}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => onOpenProfile(g.id)}
                          data-testid={`open-profile-${g.id}`}
                          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-primary/40 text-xs transition-colors"
                        >
                          <Info size={14} className="text-primary" /> Get Info
                        </button>
                        <Button
                          data-testid={`restore-${g.id}`}
                          onClick={() => restore(g)}
                          size="sm"
                          className="bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-400"
                        >
                          <ArrowCounterClockwise size={14} className="mr-1" weight="bold" /> Restore
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default BlacklistedTab;
