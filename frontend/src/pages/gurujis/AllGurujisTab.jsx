import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import ExportButtons from "@/components/ExportButtons";
import { MagnifyingGlass, Info, Star } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const inr = new Intl.NumberFormat("en-IN");
const compactInr = (n) => (n >= 1_00_000 ? `${(n / 1_00_000).toFixed(2)} L` : n >= 1_000 ? `${(n / 1_000).toFixed(1)}K` : String(n));

const AllGurujisTab = ({ onOpenProfile }) => {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      const params = { page: 1, page_size: 200 };
      if (search) params.search = search;
      axios.get(`${API}/gurujis`, { params })
        .then((r) => setRows(r.data.items || []))
        .catch(() => toast.error("Failed to load"))
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(t);
  }, [search]);

  return (
    <div className="space-y-4" data-testid="all-gurujis-tab">
      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between">
        <div className="text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 text-xs mr-2">{rows.length} gurujis</span>
          Approved gurujis — click Info for full profile, coupon, wallet and history.
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-secondary/60 w-full md:w-80">
            <MagnifyingGlass size={16} className="text-muted-foreground" />
            <input data-testid="all-gurujis-search" placeholder="Search by name or phone…" value={search} onChange={(e) => setSearch(e.target.value)} className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground" />
          </div>
          <ExportButtons
            getRows={() => rows.map((g) => ({
              "Name": g.name || g.displayName || "",
              "Phone": g.phone || g.phoneNumber || "",
              "Specialty": g.specialty || g.category || "",
              "Rating": g.avg_rating || g.rating || 0,
              "Reviews": g.review_count || 0,
              "Consultations": g.total_consultations || 0,
              "Earnings (INR)": g.total_earnings || 0,
            }))}
            filenameBase="gurujis"
            sheetName="Gurujis"
            testIdPrefix="gurujis-export"
          />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {loading ? <div className="p-8 text-sm text-muted-foreground">Loading…</div>
         : rows.length === 0 ? <div className="p-10 text-sm text-muted-foreground" data-testid="gurujis-empty">No gurujis found in Firestore.</div>
         : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-6 py-3 font-medium">Guruji</th>
                  <th className="px-6 py-3 font-medium">Phone</th>
                  <th className="px-6 py-3 font-medium">Specialty</th>
                  <th className="px-6 py-3 font-medium">Rating</th>
                  <th className="px-6 py-3 font-medium">Consultations</th>
                  <th className="px-6 py-3 font-medium">Earnings</th>
                  <th className="px-6 py-3 font-medium text-right">Info</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((g) => {
                  const name = g.name || g.displayName || g.fullName || "—";
                  const phone = g.phone || g.phoneNumber || g.mobile || "—";
                  const photo = g.photo || g.photoURL || g.profileImage || "";
                  const specialty = g.specialty || g.category || "—";
                  const rating = g.avg_rating || g.rating;
                  return (
                    <tr key={g.id} data-testid={`all-guruji-row-${g.id}`} className="hover:bg-secondary/40">
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-3">
                          {photo
                            ? <img src={photo} alt={name} className="h-9 w-9 rounded-full object-cover border border-border" />
                            : <div className="h-9 w-9 rounded-full bg-secondary border border-border" />}
                          <div className="font-medium">{name}</div>
                        </div>
                      </td>
                      <td className="px-6 py-3 tabular-nums">{phone}</td>
                      <td className="px-6 py-3 text-muted-foreground">{specialty}</td>
                      <td className="px-6 py-3">
                        <span className="inline-flex items-center gap-1 text-amber-400 text-xs"><Star size={11} weight="fill" /> {rating || "—"}</span>
                      </td>
                      <td className="px-6 py-3 tabular-nums">{inr.format(g.total_consultations || 0)}</td>
                      <td className="px-6 py-3 tabular-nums">₹ {compactInr(g.total_earnings || 0)}</td>
                      <td className="px-6 py-3 text-right">
                        <button
                          onClick={() => onOpenProfile(g.id)}
                          data-testid={`all-guruji-info-${g.id}`}
                          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-primary/40 text-xs"
                        >
                          <Info size={14} className="text-primary" /> Info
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
    </div>
  );
};

export default AllGurujisTab;
