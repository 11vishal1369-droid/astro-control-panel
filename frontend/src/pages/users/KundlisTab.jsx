import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import ExportButtons from "@/components/ExportButtons";
import { resolveRangeParams } from "@/lib/filters";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { KundliCard } from "@/pages/users/UserProfileSheet";
import { Info, MoonStars } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const inr = new Intl.NumberFormat("en-IN");

const KundlisTab = () => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [kType, setKType] = useState("all");
  const [rows, setRows] = useState([]);
  const [more, setMore] = useState(null);

  useEffect(() => {
    axios.get(`${API}/kundlis`, { params: { ...resolveRangeParams(filter), kundli_type: kType } })
      .then((r) => setRows(r.data.items))
      .catch(() => toast.error("Failed to load kundlis"));
  }, [filter, kType]);

  return (
    <div className="space-y-4" data-testid="kundlis-tab">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-primary/40 bg-primary/10 text-primary text-xs mr-2">
            <MoonStars size={12} weight="duotone" /> {rows.length} kundlis
          </span>
          Every kundli & matching request made through the User app.
        </div>
        <div className="flex items-center gap-2">
          <Select value={kType} onValueChange={setKType}>
            <SelectTrigger className="h-10 w-44 border-border bg-secondary/60" data-testid="kundli-type-filter"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="kundli">Kundli</SelectItem>
              <SelectItem value="matching">Kundli Matching</SelectItem>
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
          <ExportButtons
            getRows={() => rows.map((k) => ({
              "User": k.user_name, "Phone": k.user_phone,
              "Type": k.type === "matching" ? "Matching" : "Kundli",
              "Amount (INR)": k.amount,
              "Created": format(new Date(k.created_at), "yyyy-MM-dd HH:mm"),
            }))}
            filenameBase="kundlis"
            sheetName="Kundlis"
            testIdPrefix="kundlis-export"
          />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {rows.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No kundlis in this range.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-6 py-3 font-medium">User</th>
                  <th className="px-6 py-3 font-medium">Type</th>
                  <th className="px-6 py-3 font-medium">Created</th>
                  <th className="px-6 py-3 font-medium">Amount</th>
                  <th className="px-6 py-3 font-medium text-right">More Info</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((k) => (
                  <tr key={k.id} data-testid={`kundli-row-${k.id}`} className="hover:bg-secondary/40">
                    <td className="px-6 py-3">
                      <div className="font-medium">{k.user_name}</div>
                      <div className="text-xs text-muted-foreground tabular-nums">{k.user_phone}</div>
                    </td>
                    <td className="px-6 py-3">
                      <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest px-2 py-1 rounded border border-primary/40 bg-primary/10 text-primary">
                        {k.type === "matching" ? "Matching" : "Kundli"}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-muted-foreground">{format(new Date(k.created_at), "d MMM yyyy, HH:mm")}</td>
                    <td className="px-6 py-3 tabular-nums">₹ {inr.format(k.amount)}</td>
                    <td className="px-6 py-3 text-right">
                      <button
                        onClick={() => setMore(k)}
                        data-testid={`kundli-more-${k.id}`}
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-primary/40 text-xs transition-colors"
                      >
                        <Info size={14} className="text-primary" /> More Info
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={!!more} onOpenChange={(v) => !v && setMore(null)}>
        <DialogContent className="bg-card border-border max-w-2xl" data-testid="kundli-more-dialog">
          <DialogTitle className="text-base">Kundli Details — {more?.user_name}</DialogTitle>
          <DialogDescription>Submitted data & downloadable PDF.</DialogDescription>
          {more ? <KundliCard kundli={more} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default KundlisTab;
