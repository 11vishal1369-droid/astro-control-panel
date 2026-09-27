import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import ExportButtons from "@/components/ExportButtons";
import { resolveRangeParams } from "@/lib/filters";
import { MagnifyingGlass, FlowerLotus, Phone, CalendarBlank, Clock } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const PAGE_SIZE = 25;

const pick = (obj, ...keys) => {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== "") return obj[k];
  }
  return "";
};

const PujaInquiries = () => {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => { setPage(1); }, [filter, search]);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      const params = { ...resolveRangeParams(filter), page, page_size: PAGE_SIZE };
      if (search) params.search = search;
      axios.get(`${API}/fb/puja-inquiries`, { params })
        .then((r) => { setRows(r.data.items || []); setTotal(r.data.total || 0); })
        .catch(() => toast.error("Failed to load puja inquiries"))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [filter, page, search]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6" data-testid="puja-inquiries-page">
      <div>
        <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">User App</div>
        <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">Puja Inquiries</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-2xl">
          Every "Book Your Puja" inquiry submitted from the User Application appears here automatically.
        </p>
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between flex-wrap">
        <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-secondary/60 w-full md:w-96">
          <MagnifyingGlass size={16} className="text-muted-foreground" />
          <input
            data-testid="puja-search"
            placeholder="Search by user name, phone, puja name or type…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <DateRangeFilter value={filter} onChange={setFilter} />
          <ExportButtons
            getRows={() => rows.map((r) => ({
              "Inquiry ID": pick(r, "inquiry_id", "inquiryId") || r.id,
              "User Name": pick(r, "user_name", "userName", "name"),
              "Phone": pick(r, "user_phone", "phone", "phoneNumber", "mobile"),
              "Puja Name": pick(r, "puja_name", "pujaName", "puja"),
              "Puja Type": pick(r, "puja_type", "pujaType", "type"),
              "Request Date": pick(r, "request_date", "requestDate", "date"),
              "Request Time": pick(r, "request_time", "requestTime", "time"),
            }))}
            filenameBase="puja-inquiries"
            sheetName="Puja Inquiries"
            testIdPrefix="puja-export"
          />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-muted-foreground">Loading…</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-sm text-muted-foreground flex items-start gap-3" data-testid="puja-empty">
            <FlowerLotus size={20} className="text-primary flex-shrink-0 mt-0.5" weight="duotone" />
            <div>
              <div className="font-medium text-foreground">No puja inquiries yet.</div>
              <div className="text-xs mt-1">
                When a user submits "Book Your Puja" from the User Application, the inquiry will appear here automatically —
                no refresh or manual entry needed.
              </div>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-6 py-3 font-medium">Inquiry ID</th>
                  <th className="px-6 py-3 font-medium">User</th>
                  <th className="px-6 py-3 font-medium">Phone</th>
                  <th className="px-6 py-3 font-medium">Puja Name</th>
                  <th className="px-6 py-3 font-medium">Puja Type</th>
                  <th className="px-6 py-3 font-medium">Request Date</th>
                  <th className="px-6 py-3 font-medium">Request Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => {
                  const name = pick(r, "user_name", "userName", "name") || "—";
                  const phone = pick(r, "user_phone", "phone", "phoneNumber", "mobile") || "—";
                  const pujaName = pick(r, "puja_name", "pujaName", "puja") || "—";
                  const pujaType = pick(r, "puja_type", "pujaType", "type") || "—";
                  const reqDate = pick(r, "request_date", "requestDate", "date");
                  const reqTime = pick(r, "request_time", "requestTime", "time");
                  return (
                    <tr key={r.id} data-testid={`puja-row-${r.id}`} className="hover:bg-secondary/40">
                      <td className="px-6 py-3 font-mono text-xs">{pick(r, "inquiry_id", "inquiryId") || r.id}</td>
                      <td className="px-6 py-3 font-medium">{name}</td>
                      <td className="px-6 py-3 tabular-nums">
                        <span className="inline-flex items-center gap-1.5"><Phone size={12} className="text-muted-foreground" />{phone}</span>
                      </td>
                      <td className="px-6 py-3">
                        <span className="inline-flex items-center gap-1.5"><FlowerLotus size={13} className="text-primary" weight="duotone" />{pujaName}</span>
                      </td>
                      <td className="px-6 py-3">
                        <span className="text-[10px] uppercase tracking-widest px-2 py-1 rounded border border-primary/40 bg-primary/10 text-primary">{pujaType}</span>
                      </td>
                      <td className="px-6 py-3 text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5"><CalendarBlank size={12} />{formatDateSafe(reqDate)}</span>
                      </td>
                      <td className="px-6 py-3 text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5"><Clock size={12} />{reqTime || "—"}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="text-xs text-muted-foreground">{total} inquiries • Page {page} of {totalPages}</div>
        <div className="flex items-center gap-2">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="h-8 px-3 rounded-md border border-border bg-secondary/60 text-xs disabled:opacity-50" data-testid="puja-prev">Prev</button>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-8 px-3 rounded-md border border-border bg-secondary/60 text-xs disabled:opacity-50" data-testid="puja-next">Next</button>
        </div>
      </div>
    </div>
  );
};

const formatDateSafe = (v) => {
  if (!v) return "—";
  try { return format(new Date(v), "d MMM yyyy"); } catch { return String(v); }
};

export default PujaInquiries;
