import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import DateRangeFilter from "@/components/DateRangeFilter";
import { resolveRangeParams } from "@/lib/filters";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MagnifyingGlass, ChatText, Phone, VideoCamera, DownloadSimple, ArrowsDownUp, CalendarBlank } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const inr = new Intl.NumberFormat("en-IN");
const TYPE_ICON = { chat: ChatText, call: Phone, video: VideoCamera };
const STATUS_COLOR = {
  Scheduled: "text-primary border-primary/40 bg-primary/10",
  Completed: "text-emerald-400 border-emerald-500/40 bg-emerald-500/10",
  Cancelled: "text-rose-400 border-rose-500/40 bg-rose-500/10",
  Ongoing:   "text-sky-400 border-sky-500/40 bg-sky-500/10",
};

const Schedule = () => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date_desc");
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [data, setData] = useState({ items: [], total: 0 });
  const [details, setDetails] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const params = { ...resolveRangeParams(filter), type: typeFilter, status: statusFilter, sort_by: sortBy, page, page_size: pageSize };
      if (search) params.search = search;
      axios.get(`${API}/schedules`, { params })
        .then((r) => setData(r.data))
        .catch(() => toast.error("Failed to load schedules"));
    }, 200);
    return () => clearTimeout(t);
  }, [filter, typeFilter, statusFilter, sortBy, page, pageSize, search]);

  const exportRows = (extension) => {
    const rows = data.items.map((r) => ({
      "Schedule ID": r.schedule_id,
      Date: format(new Date(r.scheduled_at), "yyyy-MM-dd"),
      Time: format(new Date(r.scheduled_at), "HH:mm"),
      Type: r.type,
      User: r.user_name,
      "User Phone": r.user_phone,
      Guruji: r.guruji_name,
      "Guruji Phone": r.guruji_phone,
      "Duration (min)": r.duration_min,
      Fee: r.fee,
      "Payment": r.payment_status,
      Status: r.status,
      Notes: r.notes || "",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Schedules");
    XLSX.writeFile(wb, `schedules-${format(new Date(), "yyyy-MM-dd")}.${extension}`);
    toast.success(`Exported ${extension.toUpperCase()}`);
  };

  const totalPages = Math.max(1, Math.ceil(data.total / pageSize));

  return (
    <div className="space-y-6" data-testid="schedule-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Manage</div>
          <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">Schedule</h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-2xl">All upcoming and past consultation bookings between users and gurujis.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => exportRows("xlsx")} data-testid="export-xlsx" className="border-border bg-secondary/60">
            <DownloadSimple size={14} className="mr-1.5" /> XLSX
          </Button>
          <Button variant="outline" size="sm" onClick={() => exportRows("csv")} data-testid="export-csv" className="border-border bg-secondary/60">
            <DownloadSimple size={14} className="mr-1.5" /> CSV
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between flex-wrap">
        <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-secondary/60 w-full md:w-80">
          <MagnifyingGlass size={16} className="text-muted-foreground" />
          <input
            data-testid="schedule-search"
            placeholder="Search by user or guruji name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-10 w-36 border-border bg-secondary/60" data-testid="schedule-type"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="chat">Chat</SelectItem>
              <SelectItem value="call">Voice Call</SelectItem>
              <SelectItem value="video">Video Call</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-10 w-36 border-border bg-secondary/60"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="Scheduled">Scheduled</SelectItem>
              <SelectItem value="Completed">Completed</SelectItem>
              <SelectItem value="Cancelled">Cancelled</SelectItem>
              <SelectItem value="Ongoing">Ongoing</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="h-10 w-44 border-border bg-secondary/60"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="date_desc">Date — Newest first</SelectItem>
              <SelectItem value="date_asc">Date — Oldest first</SelectItem>
              <SelectItem value="user">User Name A–Z</SelectItem>
              <SelectItem value="guruji">Guruji Name A–Z</SelectItem>
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {data.items.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No scheduled consultations found.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Guruji</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.map((r) => {
                  const Icon = TYPE_ICON[r.type];
                  return (
                    <tr key={r.id} data-testid={`schedule-row-${r.id}`} className="hover:bg-secondary/40">
                      <td className="px-4 py-3 whitespace-nowrap">{format(new Date(r.scheduled_at), "d MMM yyyy")}</td>
                      <td className="px-4 py-3 tabular-nums">{format(new Date(r.scheduled_at), "HH:mm")}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest px-2 py-1 rounded border border-primary/40 bg-primary/10 text-primary">
                          <Icon size={11} weight="bold" /> {r.type}
                        </span>
                      </td>
                      <td className="px-4 py-3">{r.user_name}</td>
                      <td className="px-4 py-3">{r.guruji_name}</td>
                      <td className="px-4 py-3">
                        <span className={["text-[10px] uppercase tracking-widest px-2 py-1 rounded border", STATUS_COLOR[r.status] || ""].join(" ")}>{r.status}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setDetails(r)}
                          data-testid={`schedule-view-${r.id}`}
                          className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-primary/40 text-xs"
                        >
                          View Details
                        </button>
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
        <div className="text-xs text-muted-foreground">{data.total} results • Page {page} of {totalPages}</div>
        <div className="flex items-center gap-2">
          <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setPage(1); }}>
            <SelectTrigger className="h-9 w-32 border-border bg-secondary/60 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[10, 25, 50, 100].map((n) => <SelectItem key={n} value={String(n)}>{n} / page</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="border-border">Prev</Button>
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="border-border">Next</Button>
        </div>
      </div>

      <Dialog open={!!details} onOpenChange={(v) => !v && setDetails(null)}>
        <DialogContent className="bg-card border-border max-w-lg" data-testid="schedule-details-dialog">
          <DialogTitle className="text-base">Schedule — {details?.schedule_id}</DialogTitle>
          <DialogDescription>Full booking details.</DialogDescription>
          {details && (
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <img src={details.user_photo} alt="" className="h-10 w-10 rounded-full object-cover border border-border" />
                <div><div className="font-medium">{details.user_name}</div><div className="text-xs text-muted-foreground">{details.user_phone}</div></div>
              </div>
              <div className="flex items-center gap-3">
                <img src={details.guruji_photo} alt="" className="h-10 w-10 rounded-full object-cover border border-border" />
                <div><div className="font-medium">{details.guruji_name}</div><div className="text-xs text-muted-foreground">{details.guruji_phone}</div></div>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <Field k="Type" v={details.type} />
                <Field k="Duration" v={`${details.duration_min} min`} />
                <Field k="Date" v={format(new Date(details.scheduled_at), "d MMM yyyy")} />
                <Field k="Time" v={format(new Date(details.scheduled_at), "HH:mm")} />
                <Field k="Fee" v={`₹ ${inr.format(details.fee)}`} />
                <Field k="Payment" v={details.payment_status} />
                <Field k="Status" v={details.status} />
              </div>
              {details.notes ? <div className="text-xs text-muted-foreground border border-border rounded p-2 bg-secondary/40">{details.notes}</div> : null}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

const Field = ({ k, v }) => (
  <div className="border border-border rounded p-2 bg-secondary/40">
    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{k}</div>
    <div className="text-sm">{v}</div>
  </div>
);

export default Schedule;
