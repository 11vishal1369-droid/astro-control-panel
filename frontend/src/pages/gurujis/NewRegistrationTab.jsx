import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import DateRangeFilter from "@/components/DateRangeFilter";
import { resolveRangeParams } from "@/lib/filters";
import { CheckCircle, XCircle, IdentificationCard, Certificate, Eye } from "@phosphor-icons/react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const NewRegistrationTab = ({ onChanged }) => {
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState(null); // {url, title}

  const fetchList = async () => {
    setLoading(true);
    try {
      const params = resolveRangeParams(filter);
      const res = await axios.get(`${API}/gurujis/pending`, { params });
      setItems(res.data.items);
    } catch (e) {
      toast.error("Failed to load pending registrations");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchList(); /* eslint-disable-next-line */ }, [filter]);

  const approve = async (g) => {
    try {
      await axios.post(`${API}/gurujis/${g.id}/approve`);
      toast.success(`${g.name} approved`);
      setItems((prev) => prev.filter((x) => x.id !== g.id));
      onChanged?.();
    } catch { toast.error("Approve failed"); }
  };

  const reject = async (g) => {
    try {
      await axios.post(`${API}/gurujis/${g.id}/reject`);
      toast.success(`${g.name} rejected`);
      setItems((prev) => prev.filter((x) => x.id !== g.id));
      onChanged?.();
    } catch { toast.error("Reject failed"); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-border bg-secondary/60 text-xs mr-2">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> {items.length} pending
          </span>
          Newly registered gurujis awaiting document verification.
        </div>
        <DateRangeFilter value={filter} onChange={setFilter} />
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden" data-testid="pending-list">
        {loading ? (
          <div className="p-8 text-sm text-muted-foreground">Loading…</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-sm text-muted-foreground">No pending gurujis in this range.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-6 py-3 font-medium">Guruji</th>
                  <th className="px-6 py-3 font-medium">Phone</th>
                  <th className="px-6 py-3 font-medium">Registered</th>
                  <th className="px-6 py-3 font-medium">Aadhaar</th>
                  <th className="px-6 py-3 font-medium">Certification</th>
                  <th className="px-6 py-3 font-medium text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((g) => (
                  <tr key={g.id} data-testid={`pending-row-${g.id}`} className="hover:bg-secondary/40">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <img src={g.photo} alt={g.name} className="h-10 w-10 rounded-full object-cover border border-border" />
                        <div>
                          <div className="font-medium">{g.name}</div>
                          <div className="text-xs text-muted-foreground">{g.specialty}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 tabular-nums">{g.phone}</td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {format(new Date(g.registered_at), "d MMM yyyy, HH:mm")}
                    </td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() => setPreview({ url: g.aadhaar_image, title: `Aadhaar — ${g.aadhaar_number}` })}
                        className="group inline-flex items-center gap-2 text-left"
                        data-testid={`view-aadhaar-${g.id}`}
                      >
                        <div className="h-10 w-14 rounded border border-border bg-secondary overflow-hidden">
                          <img src={g.aadhaar_image} alt="aadhaar" className="h-full w-full object-cover" />
                        </div>
                        <div>
                          <div className="text-xs tabular-nums">{g.aadhaar_number}</div>
                          <div className="text-[10px] text-muted-foreground group-hover:text-primary inline-flex items-center gap-1">
                            <Eye size={10} /> View
                          </div>
                        </div>
                      </button>
                    </td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() => setPreview({ url: g.cert_image, title: `Certification — ${g.name}` })}
                        className="group inline-flex items-center gap-2"
                        data-testid={`view-cert-${g.id}`}
                      >
                        <div className="h-10 w-14 rounded border border-border bg-secondary overflow-hidden">
                          <img src={g.cert_image} alt="cert" className="h-full w-full object-cover" />
                        </div>
                        <div className="text-[10px] text-muted-foreground group-hover:text-primary inline-flex items-center gap-1">
                          <Certificate size={12} /> View
                        </div>
                      </button>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          data-testid={`approve-${g.id}`}
                          onClick={() => approve(g)}
                          size="sm"
                          className="bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-400"
                        >
                          <CheckCircle size={14} className="mr-1" weight="bold" /> Approve
                        </Button>
                        <Button
                          data-testid={`reject-${g.id}`}
                          onClick={() => reject(g)}
                          size="sm"
                          variant="outline"
                          className="border-rose-500/40 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <XCircle size={14} className="mr-1" weight="bold" /> Reject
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

      <Dialog open={!!preview} onOpenChange={(v) => !v && setPreview(null)}>
        <DialogContent className="bg-card border-border max-w-2xl" data-testid="doc-preview-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <IdentificationCard size={18} className="text-primary" /> {preview?.title}
            </DialogTitle>
            <DialogDescription>Verify the uploaded document image before approving.</DialogDescription>
          </DialogHeader>
          {preview?.url ? (
            <img src={preview.url} alt="document" className="w-full rounded border border-border" />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default NewRegistrationTab;
