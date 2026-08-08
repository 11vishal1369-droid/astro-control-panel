import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, ArrowUp, ArrowDown, Trash, DeviceMobile, User } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const BannersTab = () => (
  <Tabs defaultValue="user" className="w-full">
    <TabsList className="bg-secondary/60 border border-border h-10 p-1 rounded-lg">
      <TabsTrigger value="user"   data-testid="banners-tab-user"   className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-4 h-8"><User size={13} className="mr-1" /> User App</TabsTrigger>
      <TabsTrigger value="guruji" data-testid="banners-tab-guruji" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-4 h-8"><DeviceMobile size={13} className="mr-1" /> Guruji App</TabsTrigger>
    </TabsList>
    <TabsContent value="user"   className="mt-6"><BannerList appKey="user" /></TabsContent>
    <TabsContent value="guruji" className="mt-6"><BannerList appKey="guruji" /></TabsContent>
  </Tabs>
);

const emptyDraft = { title: "", subtitle: "", image: "", cta: "", link: "", enabled: true };

const BannerList = ({ appKey }) => {
  const [rows, setRows] = useState([]);
  const [draft, setDraft] = useState(null);

  const load = () => axios.get(`${API}/content/banners`, { params: { app: appKey } }).then((r) => setRows(r.data.items)).catch(() => toast.error("Failed to load"));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [appKey]);

  const patch = async (id, body) => { await axios.patch(`${API}/content/banners/${id}`, body); load(); };
  const del = async (id) => { await axios.delete(`${API}/content/banners/${id}`); toast.success("Removed"); load(); };
  const create = async () => {
    if (!draft.title || !draft.image) { toast.error("Title and image URL are required"); return; }
    await axios.post(`${API}/content/banners`, draft, { params: { app: appKey } });
    toast.success("Banner published — live in the app");
    setDraft(null); load();
  };
  const reorder = async (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= rows.length) return;
    await Promise.all([
      patch(rows[idx].id, { order: rows[target].order }),
      patch(rows[target].id, { order: rows[idx].order }),
    ]);
  };

  return (
    <div className="space-y-4" data-testid={`banner-list-${appKey}`}>
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">{rows.length} banners live in the {appKey === "user" ? "User" : "Guruji"} app.</div>
        <Button onClick={() => setDraft(emptyDraft)} data-testid={`banner-add-${appKey}`} className="bg-primary hover:bg-primary/90"><Plus size={14} className="mr-1" weight="bold" /> New Banner</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {rows.map((b, i) => (
          <div key={b.id} data-testid={`banner-card-${b.id}`} className="rounded-lg border border-border bg-card overflow-hidden group">
            <div className="relative h-32 bg-secondary overflow-hidden">
              <img src={b.image} alt={b.title} className="w-full h-full object-cover" />
              <div className="absolute top-2 right-2 flex items-center gap-1">
                <button onClick={() => reorder(i, -1)} className="h-7 w-7 rounded bg-black/60 hover:bg-black/80 text-white flex items-center justify-center" data-testid={`banner-up-${b.id}`}><ArrowUp size={12} /></button>
                <button onClick={() => reorder(i, 1)}  className="h-7 w-7 rounded bg-black/60 hover:bg-black/80 text-white flex items-center justify-center" data-testid={`banner-down-${b.id}`}><ArrowDown size={12} /></button>
                <button onClick={() => del(b.id)}    className="h-7 w-7 rounded bg-black/60 hover:bg-rose-500/80 text-white flex items-center justify-center" data-testid={`banner-del-${b.id}`}><Trash size={12} /></button>
              </div>
            </div>
            <div className="p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium truncate">{b.title}</div>
                  <div className="text-xs text-muted-foreground truncate">{b.subtitle}</div>
                </div>
                <Switch checked={!!b.enabled} onCheckedChange={(v) => patch(b.id, { enabled: v })} data-testid={`banner-toggle-${b.id}`} />
              </div>
              <div className="text-[10px] text-muted-foreground font-mono truncate">{b.link}</div>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!draft} onOpenChange={(v) => !v && setDraft(null)}>
        <DialogContent className="bg-card border-border max-w-lg" data-testid={`banner-new-dialog-${appKey}`}>
          <DialogTitle>New {appKey === "user" ? "User" : "Guruji"} Banner</DialogTitle>
          <DialogDescription>Goes live immediately via the app content API.</DialogDescription>
          {draft && (
            <div className="space-y-3">
              <Field label="Title"><Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} data-testid="banner-field-title" /></Field>
              <Field label="Subtitle"><Input value={draft.subtitle} onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })} /></Field>
              <Field label="Image URL"><Input value={draft.image} onChange={(e) => setDraft({ ...draft, image: e.target.value })} data-testid="banner-field-image" placeholder="https://…" /></Field>
              <Field label="CTA"><Input value={draft.cta} onChange={(e) => setDraft({ ...draft, cta: e.target.value })} placeholder="Talk Now" /></Field>
              <Field label="Deep link"><Input value={draft.link} onChange={(e) => setDraft({ ...draft, link: e.target.value })} placeholder="app://…" /></Field>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setDraft(null)} className="border-border">Cancel</Button>
                <Button onClick={create} data-testid="banner-publish" className="bg-primary hover:bg-primary/90">Publish</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

const Field = ({ label, children }) => (
  <div className="space-y-1"><Label className="text-xs text-muted-foreground">{label}</Label>{children}</div>
);

export default BannersTab;
