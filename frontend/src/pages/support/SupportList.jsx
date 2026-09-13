import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import ExportButtons from "@/components/ExportButtons";
import { resolveRangeParams } from "@/lib/filters";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MagnifyingGlass, PaperPlaneRight, XCircle, ChatCircleText } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const PAGE_SIZE = 25;

const STATUS_COLOR = {
  Open:          "text-amber-400   border-amber-500/40   bg-amber-500/10",
  "In Progress": "text-sky-400     border-sky-500/40     bg-sky-500/10",
  Closed:        "text-emerald-400 border-emerald-500/40 bg-emerald-500/10",
};

const SupportList = ({ audience }) => {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [openTicket, setOpenTicket] = useState(null);
  const [closeConfirm, setCloseConfirm] = useState(null);

  useEffect(() => { setPage(1); }, [audience, filter, status, search]);

  const load = () => {
    const params = { audience, ...resolveRangeParams(filter), page, page_size: PAGE_SIZE };
    if (status !== "all") params.status = status;
    if (search) params.search = search;
    axios.get(`${API}/fb/support`, { params })
      .then((r) => { setRows(r.data.items || []); setTotal(r.data.total || 0); })
      .catch(() => toast.error("Failed to load tickets"));
  };

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audience, filter, status, page, search]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const buildExportRows = async () => {
    const params = { audience, ...resolveRangeParams(filter), page: 1, page_size: 1000 };
    if (status !== "all") params.status = status;
    if (search) params.search = search;
    const r = await axios.get(`${API}/fb/support`, { params });
    return (r.data.items || []).map((row) => ({
      "Ticket ID": row.ticket_id || row.ticketId || row.id,
      "Name": row.sender_name || row.senderName || row.name || "",
      "Phone": row.sender_phone || row.senderPhone || row.phone || "",
      "Description": row.description || row.message || "",
      "Status": row.status || "",
      "Created": (() => { try { return format(new Date(row.created_at || row.createdAt), "yyyy-MM-dd HH:mm"); } catch { return ""; } })(),
      "Last Message": (() => { try { return format(new Date(row.last_message_at || row.lastMessageAt || row.created_at || row.createdAt), "yyyy-MM-dd HH:mm"); } catch { return ""; } })(),
    }));
  };

  const doCloseChat = async (id) => {
    await axios.patch(`${API}/support/tickets/${id}/status`, { status: "Closed" });
    toast.success("Chat closed");
    setCloseConfirm(null);
    setOpenTicket(null);
    load();
  };

  return (
    <div className="space-y-4" data-testid={`support-list-${audience}`}>
      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between flex-wrap">
        <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-secondary/60 w-full md:w-80">
          <MagnifyingGlass size={16} className="text-muted-foreground" />
          <input
            data-testid={`support-search-${audience}`}
            placeholder={audience === "user" ? "Search user name or phone…" : "Search Guruji name or phone…"}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="h-10 w-40 border-border bg-secondary/60" data-testid={`support-status-${audience}`}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="Open">Open</SelectItem>
              <SelectItem value="In Progress">In Progress</SelectItem>
              <SelectItem value="Closed">Closed</SelectItem>
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
          <ExportButtons getRows={buildExportRows} filenameBase={`support-${audience}`} sheetName="Support" testIdPrefix={`support-export-${audience}`} />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {rows.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No support tickets found.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium">Ticket</th>
                  <th className="px-4 py-3 font-medium">{audience === "user" ? "User" : "Guruji"}</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 font-medium">Date &amp; Time</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} data-testid={`ticket-row-${r.id}`} className="hover:bg-secondary/40">
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{r.ticket_id}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {r.sender_photo ? <img src={r.sender_photo} alt="" className="h-7 w-7 rounded-full object-cover border border-border" /> : null}
                        <span>{r.sender_name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{r.sender_phone}</td>
                    <td className="px-4 py-3 max-w-md truncate" title={r.description}>{r.description}</td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{format(new Date(r.created_at), "d MMM, HH:mm")}</td>
                    <td className="px-4 py-3">
                      <span className={["text-[10px] uppercase tracking-widest px-2 py-1 rounded border whitespace-nowrap", STATUS_COLOR[r.status] || ""].join(" ")}>{r.status}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setOpenTicket(r)}
                          data-testid={`ticket-reply-${r.id}`}
                          className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-primary/40 text-xs"
                        >
                          <ChatCircleText size={12} /> Reply
                        </button>
                        {r.status !== "Closed" && (
                          <button
                            onClick={() => setCloseConfirm(r)}
                            data-testid={`ticket-close-${r.id}`}
                            className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-rose-500/40 text-xs text-rose-300"
                          >
                            <XCircle size={12} /> Close
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="text-xs text-muted-foreground">{total} results • Page {page} of {totalPages}</div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="border-border">Prev</Button>
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="border-border">Next</Button>
        </div>
      </div>

      <ChatDialog
        ticket={openTicket}
        onClose={() => setOpenTicket(null)}
        onCloseChat={() => setCloseConfirm(openTicket)}
        refresh={load}
        audience={audience}
      />

      <AlertDialog open={!!closeConfirm} onOpenChange={(v) => !v && setCloseConfirm(null)}>
        <AlertDialogContent data-testid="ticket-close-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>Close this chat?</AlertDialogTitle>
            <AlertDialogDescription>
              The customer won't be able to reply after this. Mark it as resolved only once the issue is fully sorted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => doCloseChat(closeConfirm.id)}>Yes, close chat</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

const ChatDialog = ({ ticket, onClose, onCloseChat, refresh, audience }) => {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [detail, setDetail] = useState(null);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!ticket) return;
    axios.get(`${API}/support/tickets/${ticket.id}`)
      .then((r) => { setMsgs(r.data.messages); setDetail(r.data.ticket); })
      .catch(() => toast.error("Failed to load chat"));
    setText("");
  }, [ticket]);

  useEffect(() => {
    if (bottomRef.current) bottomRef.current.scrollIntoView({ behavior: "smooth" });
  }, [msgs.length]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    try {
      const r = await axios.post(`${API}/support/tickets/${ticket.id}/reply`, { text: body });
      setMsgs((cur) => [...cur, r.data]);
      setText("");
      refresh();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed to send");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={!!ticket} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="bg-card border-border max-w-2xl p-0 overflow-hidden" data-testid="ticket-chat-dialog">
        <div className="px-5 pt-4 pb-3 border-b border-border">
          <DialogTitle className="text-base flex items-center gap-2">
            <ChatCircleText size={16} className="text-primary" />
            {detail?.sender_name} • <span className="font-mono text-xs text-muted-foreground">{detail?.ticket_id}</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {detail?.sender_phone} • {audience === "user" ? "User Support" : "Guruji Support"} • {detail?.status}
          </DialogDescription>
        </div>

        <div className="h-[420px] overflow-y-auto px-5 py-4 space-y-3 bg-[hsl(240_6%_6%)]" data-testid="ticket-chat-messages">
          {msgs.map((m) => {
            const mine = m.author === "admin";
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={[
                  "max-w-[75%] rounded-2xl px-3.5 py-2 text-sm shadow-sm border",
                  mine
                    ? "bg-primary/15 border-primary/40 text-foreground rounded-br-sm"
                    : "bg-secondary/60 border-border rounded-bl-sm",
                ].join(" ")}>
                  <div className={"text-[10px] uppercase tracking-widest mb-0.5 " + (mine ? "text-primary/80" : "text-muted-foreground")}>
                    {mine ? "Admin" : m.author_name}
                  </div>
                  <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>
                  <div className="text-[10px] text-muted-foreground mt-1">{format(new Date(m.at), "d MMM yyyy, HH:mm")}</div>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        <div className="px-5 py-3 border-t border-border bg-card">
          {detail?.status === "Closed" ? (
            <div className="text-xs text-muted-foreground text-center py-2">This chat has been closed.</div>
          ) : (
            <div className="flex items-end gap-2">
              <Textarea
                data-testid="ticket-reply-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send(); }}
                rows={2}
                placeholder="Type your reply… (Cmd/Ctrl + Enter to send)"
                className="min-h-[52px] resize-none bg-secondary/40 border-border"
              />
              <div className="flex flex-col gap-1">
                <Button size="sm" onClick={send} disabled={sending || !text.trim()} className="bg-primary hover:bg-primary/90" data-testid="ticket-reply-send">
                  <PaperPlaneRight size={13} className="mr-1" weight="bold" /> Send
                </Button>
                <Button size="sm" variant="outline" className="border-border text-rose-300 hover:text-rose-200" onClick={onCloseChat} data-testid="ticket-chat-close">
                  <XCircle size={13} className="mr-1" /> Close chat
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SupportList;
