import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Translate, PencilSimple, Trash } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const LanguagesTab = () => {
  const [langs, setLangs] = useState([]);
  const [translations, setTranslations] = useState([]);
  const [langDraft, setLangDraft] = useState(null);
  const [tDraft, setTDraft] = useState(null);

  const load = () => {
    axios.get(`${API}/content/languages`).then((r) => setLangs(r.data.items));
    axios.get(`${API}/content/translations`).then((r) => setTranslations(r.data.items));
  };
  useEffect(() => { load(); }, []);

  const toggleLang = async (code, enabled) => {
    await axios.patch(`${API}/content/languages/${code}`, { enabled });
    setLangs((prev) => prev.map((l) => l.code === code ? { ...l, enabled } : l));
    toast.success(`${code.toUpperCase()} ${enabled ? "enabled" : "disabled"}`);
  };
  const addLang = async () => {
    if (!langDraft.code || !langDraft.name) return toast.error("Code and Name required");
    try {
      await axios.post(`${API}/content/languages`, langDraft);
      toast.success("Language added");
      setLangDraft(null); load();
    } catch (e) { toast.error(e?.response?.data?.detail || "Failed"); }
  };
  const upsertT = async () => {
    if (!tDraft.key) return toast.error("Key required");
    await axios.post(`${API}/content/translations`, { key: tDraft.key, values: tDraft.values });
    toast.success("Translation saved");
    setTDraft(null); load();
  };
  const delT = async (key) => { await axios.delete(`${API}/content/translations/${encodeURIComponent(key)}`); toast.success("Removed"); load(); };

  return (
    <div className="space-y-6" data-testid="languages-tab">
      <section className="rounded-lg border border-border bg-card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Supported languages</div>
            <h2 className="text-lg font-medium mt-1">Languages</h2>
          </div>
          <Button onClick={() => setLangDraft({ code: "", name: "", native_name: "", enabled: true })} data-testid="lang-add" className="bg-primary hover:bg-primary/90"><Plus size={14} className="mr-1" weight="bold" /> Add Language</Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {langs.map((l) => (
            <div key={l.code} data-testid={`lang-card-${l.code}`} className="rounded-md border border-border bg-secondary/40 p-3 flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-primary/10 border border-primary/40 text-primary flex items-center justify-center font-semibold text-sm">{l.code.toUpperCase()}</div>
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{l.name}</div>
                <div className="text-xs text-muted-foreground truncate">{l.native_name}</div>
              </div>
              <Switch checked={!!l.enabled} onCheckedChange={(v) => toggleLang(l.code, v)} data-testid={`lang-toggle-${l.code}`} />
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Translation keys</div>
            <h2 className="text-lg font-medium mt-1 flex items-center gap-2"><Translate size={16} className="text-primary" /> Translations</h2>
          </div>
          <Button onClick={() => setTDraft({ key: "", values: Object.fromEntries(langs.map((l) => [l.code, ""])) })} data-testid="translation-add" className="bg-primary hover:bg-primary/90"><Plus size={14} className="mr-1" weight="bold" /> Add Key</Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground bg-secondary/40">
              <tr className="text-left">
                <th className="px-4 py-3 font-medium">Key</th>
                {langs.map((l) => <th key={l.code} className="px-4 py-3 font-medium">{l.code.toUpperCase()}</th>)}
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {translations.map((t) => (
                <tr key={t.key} data-testid={`t-row-${t.key}`}>
                  <td className="px-4 py-3 font-mono text-xs">{t.key}</td>
                  {langs.map((l) => <td key={l.code} className="px-4 py-3">{t.values?.[l.code] || <span className="text-muted-foreground italic">—</span>}</td>)}
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button onClick={() => setTDraft({ key: t.key, values: t.values || {} })} className="h-7 w-7 rounded border border-border hover:border-primary hover:text-primary text-muted-foreground flex items-center justify-center" data-testid={`t-edit-${t.key}`}><PencilSimple size={12} /></button>
                      <button onClick={() => delT(t.key)} className="h-7 w-7 rounded border border-border hover:border-rose-500 hover:text-rose-400 text-muted-foreground flex items-center justify-center"><Trash size={12} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={!!langDraft} onOpenChange={(v) => !v && setLangDraft(null)}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogTitle>Add Language</DialogTitle>
          <DialogDescription>Add a new supported language.</DialogDescription>
          {langDraft && (
            <div className="space-y-3">
              <F l="Code (e.g. bn)"><Input maxLength={5} value={langDraft.code} onChange={(e) => setLangDraft({ ...langDraft, code: e.target.value.toLowerCase() })} data-testid="lang-field-code" /></F>
              <F l="Name (English)"><Input value={langDraft.name} onChange={(e) => setLangDraft({ ...langDraft, name: e.target.value })} data-testid="lang-field-name" /></F>
              <F l="Native name"><Input value={langDraft.native_name} onChange={(e) => setLangDraft({ ...langDraft, native_name: e.target.value })} /></F>
              <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setLangDraft(null)} className="border-border">Cancel</Button><Button onClick={addLang} data-testid="lang-save" className="bg-primary hover:bg-primary/90">Add</Button></div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!tDraft} onOpenChange={(v) => !v && setTDraft(null)}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogTitle>Translation Key</DialogTitle>
          <DialogDescription>Add or edit values across languages.</DialogDescription>
          {tDraft && (
            <div className="space-y-3">
              <F l="Key (e.g. home.title)"><Input value={tDraft.key} onChange={(e) => setTDraft({ ...tDraft, key: e.target.value })} data-testid="t-field-key" /></F>
              {langs.map((l) => (
                <F key={l.code} l={`${l.name} (${l.code.toUpperCase()})`}>
                  <Input value={tDraft.values?.[l.code] || ""} onChange={(e) => setTDraft({ ...tDraft, values: { ...tDraft.values, [l.code]: e.target.value } })} data-testid={`t-field-${l.code}`} />
                </F>
              ))}
              <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setTDraft(null)} className="border-border">Cancel</Button><Button onClick={upsertT} data-testid="t-save" className="bg-primary hover:bg-primary/90">Save</Button></div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

const F = ({ l, children }) => (
  <div className="space-y-1"><Label className="text-xs text-muted-foreground">{l}</Label>{children}</div>
);

export default LanguagesTab;
