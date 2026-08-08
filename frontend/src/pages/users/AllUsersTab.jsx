import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import ExportButtons from "@/components/ExportButtons";
import { resolveRangeParams } from "@/lib/filters";
import { MagnifyingGlass, Info } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const AllUsersTab = ({ onOpenProfile }) => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      axios.get(`${API}/users`, { params: { ...resolveRangeParams(filter), ...(search && { search }) } })
        .then((r) => setRows(r.data.items))
        .catch(() => toast.error("Failed to load users"))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [filter, search]);

  return (
    <div className="space-y-4" data-testid="all-users-tab">
      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between">
        <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-secondary/60 w-full md:w-80">
          <MagnifyingGlass size={16} className="text-muted-foreground" />
          <input
            data-testid="users-search"
            placeholder="Search by name or phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <DateRangeFilter value={filter} onChange={setFilter} />
          <ExportButtons
            getRows={() => rows.map((u) => ({
              "Name": u.name, "Phone": u.phone, "Email": u.email,
              "Registered": format(new Date(u.registered_at), "yyyy-MM-dd"),
              "Wallet Balance (INR)": u.wallet_balance ?? 0,
            }))}
            filenameBase="users"
            sheetName="Users"
            testIdPrefix="users-export"
          />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {loading ? <div className="p-8 text-sm text-muted-foreground">Loading…</div>
         : rows.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No users match.</div>
         : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-6 py-3 font-medium">User</th>
                  <th className="px-6 py-3 font-medium">Phone</th>
                  <th className="px-6 py-3 font-medium">Email</th>
                  <th className="px-6 py-3 font-medium">Registered</th>
                  <th className="px-6 py-3 font-medium text-right">Info</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((u) => (
                  <tr key={u.id} data-testid={`user-row-${u.id}`} className="hover:bg-secondary/40">
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <img src={u.photo} alt={u.name} className="h-9 w-9 rounded-full object-cover border border-border" />
                        <div className="font-medium">{u.name}</div>
                      </div>
                    </td>
                    <td className="px-6 py-3 tabular-nums">{u.phone}</td>
                    <td className="px-6 py-3 text-muted-foreground truncate">{u.email}</td>
                    <td className="px-6 py-3 text-muted-foreground">{format(new Date(u.registered_at), "d MMM yyyy")}</td>
                    <td className="px-6 py-3 text-right">
                      <button
                        onClick={() => onOpenProfile(u.id)}
                        data-testid={`user-info-${u.id}`}
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-primary/40 text-xs transition-colors"
                      >
                        <Info size={14} className="text-primary" /> Info
                      </button>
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

export default AllUsersTab;
