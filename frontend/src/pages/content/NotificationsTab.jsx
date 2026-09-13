import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PaperPlaneRight, Users, Sparkle, Bell } from "@phosphor-icons/react";
import { format as dfFormat } from "date-fns";
import ExportButtons from "@/components/ExportButtons";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const NotificationsTab = () => (
  <Tabs defaultValue="users" className="w-full">
    <TabsList className="bg-secondary/60 border border-border h-10 p-1 rounded-lg">
      <TabsTrigger value="users"   data-testid="notif-tab-users"   className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-4 h-8"><Users size={13} className="mr-1" /> For Users</TabsTrigger>
      <TabsTrigger value="gurujis" data-testid="notif-tab-gurujis" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-4 h-8"><Sparkle size={13} className="mr-1" /> For Guruji</TabsTrigger>
    </TabsList>
    <TabsContent value="users"   className="mt-6"><NotificationList audience="users" /></TabsContent>
    <TabsContent value="gurujis" className="mt-6"><NotificationList audience="gurujis" /></TabsContent>
  </Tabs>
);

const NotificationList = ({ audience }) => {
  const [rows, setRows] = useState([]);
  const [draft, setDraft] = useState(null);

  const load = () => {
    const audienceForFilter = audience === "users" ? "user" : "guruji";
    axios.get(`${API}/fb/notifications`, { params: { audience: audienceForFilter, page: 1, page_size: 500 } })
      .then((r) => setRows((r.data.items || []).filter(n => !n.audience || n.audience === audienceForFilter || n.audience === audience)))
      .catch(() => toast.error("Failed to load"));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [audience]);

  const send = async () => {
    if (!draft.title || !draft.message) { toast.error("Title and message required"); return; }
    await axios.post(`${API}/content/notifications/send`, { audience, ...draft });
    toast.success(`Notification sent to ${audience === "users" ? "all users" : "all gurujis"}`);
    setDraft(null);
    load();
  };

  return (
    <div className="space-y-4" data-testid={`notif-list-${audience}`}>
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">{rows.length} notifications sent to {audience === "users" ? "users" : "gurujis"}.</div>
        <div className="flex items-center gap-2">
          <ExportButtons
            getRows={() => rows.map((n) => ({
              "Notification ID": n.notification_id,
              "Audience": n.audience,
              "Title": n.title, "Message": n.message,
              "Recipients": n.recipients, "Status": n.delivery_status,
              "Sent By": n.sent_by,
              "Sent At": dfFormat(new Date(n.sent_at), "yyyy-MM-dd HH:mm"),
            }))}
            filenameBase={`notifications-${audience}`}
            sheetName="Notifications"
            testIdPrefix={`notif-export-${audience}`}
          />
          <Button onClick={() => setDraft({ title: "", message: "", image: "", link: "" })} data-testid={`notif-send-btn-${audience}`} className="bg-primary hover:bg-primary/90">
            <PaperPlaneRight size={14} className="mr-1.5" weight="bold" /> Send Notification
          </Button>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {rows.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No notifications yet.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">Title / Message</th>
                  <th className="px-4 py-3 font-medium">Recipients</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Sent</th>
                  <th className="px-4 py-3 font-medium">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((n) => (
                  <tr key={n.id} data-testid={`notif-row-${n.id}`} className="hover:bg-secondary/40">
                    <td className="px-4 py-3 font-mono text-xs">{n.notification_id}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium flex items-center gap-2"><Bell size={12} className="text-primary" /> {n.title}</div>
                      <div className="text-xs text-muted-foreground line-clamp-1">{n.message}</div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{n.recipients}</td>
                    <td className="px-4 py-3">
                      <span className="text-[10px] uppercase tracking-widest px-2 py-1 rounded border text-emerald-400 border-emerald-500/30 bg-emerald-500/10">{n.delivery_status}</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{format(new Date(n.sent_at), "d MMM, HH:mm")}</td>
                    <td className="px-4 py-3 text-muted-foreground">{n.sent_by}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={!!draft} onOpenChange={(v) => !v && setDraft(null)}>
        <DialogContent className="bg-card border-border max-w-md" data-testid={`notif-dialog-${audience}`}>
          <DialogTitle>Send to all {audience === "users" ? "users" : "gurujis"}</DialogTitle>
          <DialogDescription>Delivered instantly through the app content API.</DialogDescription>
          {draft && (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Title</Label>
                <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} data-testid="notif-field-title" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Message</Label>
                <Textarea rows={3} value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })} data-testid="notif-field-message" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Image URL (optional)</Label>
                <Input value={draft.image} onChange={(e) => setDraft({ ...draft, image: e.target.value })} placeholder="https://…" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Deep link (optional)</Label>
                <Input value={draft.link} onChange={(e) => setDraft({ ...draft, link: e.target.value })} placeholder="app://…" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setDraft(null)} className="border-border">Cancel</Button>
                <Button onClick={send} data-testid="notif-confirm" className="bg-primary hover:bg-primary/90">Send</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default NotificationsTab;
