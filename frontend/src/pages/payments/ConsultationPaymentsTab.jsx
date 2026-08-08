import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import ExportButtons from "@/components/ExportButtons";
import { resolveRangeParams } from "@/lib/filters";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { MagnifyingGlass, PencilSimple, Check, X } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const inr = new Intl.NumberFormat("en-IN");
const compactInr = (n) => (n >= 1_00_000 ? `${(n / 1_00_000).toFixed(2)} L` : n >= 1_000 ? `${(n / 1_000).toFixed(1)}K` : String(n));

const ConsultationPaymentsTab = () => {
  const [filter, setFilter] = useState({ preset: "30d", start_date: null, end_date: null });
  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [data, setData] = useState({ items: [], totals: {}, commission_pct: 30 });
  const [editingPct, setEditingPct] = useState(false);
  const [pctInput, setPctInput] = useState(30);

  const load = () => {
    const params = { ...resolveRangeParams(filter), type: typeFilter };
    if (search) params.search = search;
    axios.get(`${API}/payments/consultations`, { params })
      .then((r) => { setData(r.data); setPctInput(r.data.commission_pct); })
      .catch(() => toast.error("Failed to load"));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [filter, typeFilter, search]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveCommission = async () => {
    try {
      await axios.patch(`${API}/config/commission`, { commission_pct: Number(pctInput) });
      toast.success(`Commission set to ${pctInput}%`);
      setEditingPct(false);
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Update failed");
    }
  };

  return (
    <div className="space-y-4" data-testid="pay-consult-tab">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <Pill label="Consultations" value={inr.format(data.totals.total ?? 0)} testId="pc-total" />
        <Pill label="Users paid" value={`₹ ${compactInr(data.totals.amount_paid ?? 0)}`} testId="pc-user" />
        <Pill label="Guruji share" value={`₹ ${compactInr(data.totals.guruji_amount ?? 0)}`} tone="good" testId="pc-guruji" />
        <div className="rounded-lg border border-primary/40 bg-primary/5 p-4" data-testid="pc-commission">
          <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground flex items-center justify-between">
            <span>Commission</span>
            <button onClick={() => setEditingPct((v) => !v)} data-testid="pc-commission-edit" className="text-primary hover:opacity-80"><PencilSimple size={12} /></button>
          </div>
          {editingPct ? (
            <div className="mt-2 flex items-center gap-2">
              <input type="number" min={0} max={90} value={pctInput} onChange={(e) => setPctInput(e.target.value)} data-testid="pc-commission-input" className="w-16 h-8 rounded border border-border bg-secondary/60 px-2 text-sm" />
              <span>%</span>
              <Button size="sm" onClick={saveCommission} data-testid="pc-commission-save" className="h-7 px-2 bg-primary hover:bg-primary/90"><Check size={12} /></Button>
              <Button size="sm" variant="outline" onClick={() => { setEditingPct(false); setPctInput(data.commission_pct); }} className="h-7 px-2 border-border"><X size={12} /></Button>
            </div>
          ) : (
            <div className="mt-2 text-2xl font-semibold text-primary">{data.commission_pct ?? 30}%</div>
          )}
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between flex-wrap">
        <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-secondary/60 w-full md:w-80">
          <MagnifyingGlass size={16} className="text-muted-foreground" />
          <input data-testid="pc-search" placeholder="Search by user, guruji, phone, ID…" value={search} onChange={(e) => setSearch(e.target.value)} className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground" />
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
          <ExportButtons
            getRows={() => (data.items || []).map((r) => ({
              "Consult ID": r.consult_id, "User": r.user_name, "User Phone": r.user_phone,
              "Guruji": r.guruji_name, "Type": r.type,
              "When": format(new Date(r.started_at), "yyyy-MM-dd HH:mm"),
              "User Paid (INR)": r.amount,
              "Guruji Amount": r.guruji_amount,
              "Platform Commission": r.platform_commission,
            }))}
            filenameBase="consultation-payments"
            sheetName="Consultations"
            testIdPrefix="pc-export"
          />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {data.items.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No consultations in this range.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium">Consult ID</th>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Guruji</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">User paid</th>
                  <th className="px-4 py-3 font-medium">Guruji</th>
                  <th className="px-4 py-3 font-medium">Commission</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.slice(0, 200).map((r) => (
                  <tr key={r.id} data-testid={`pc-row-${r.id}`} className="hover:bg-secondary/40">
                    <td className="px-4 py-3 font-mono text-xs">{r.consult_id}</td>
                    <td className="px-4 py-3">
                      <div>{r.user_name}</div>
                      <div className="text-[10px] text-muted-foreground tabular-nums">{r.user_phone}</div>
                    </td>
                    <td className="px-4 py-3">{r.guruji_name}</td>
                    <td className="px-4 py-3 uppercase text-[10px] tracking-widest">{r.type}</td>
                    <td className="px-4 py-3 text-muted-foreground">{format(new Date(r.started_at), "d MMM, HH:mm")}</td>
                    <td className="px-4 py-3 tabular-nums">₹ {inr.format(r.amount)}</td>
                    <td className="px-4 py-3 tabular-nums text-emerald-400">₹ {inr.format(r.guruji_amount)}</td>
                    <td className="px-4 py-3 tabular-nums text-amber-400">₹ {inr.format(r.platform_commission)}</td>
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

const Pill = ({ label, value, tone, testId }) => (
  <div className="rounded-lg border border-border bg-card p-4" data-testid={testId}>
    <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{label}</div>
    <div className={["text-xl font-semibold tracking-tight mt-2", tone === "good" ? "text-emerald-400" : ""].join(" ")}>{value}</div>
  </div>
);

export default ConsultationPaymentsTab;
