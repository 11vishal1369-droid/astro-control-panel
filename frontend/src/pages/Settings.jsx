import { useMemo, useState } from "react";
import { useI18n, LANGUAGES } from "@/lib/i18n";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Translate, Calculator, GlobeHemisphereWest, Percent, CurrencyInr as CurrencyInrIcon } from "@phosphor-icons/react";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

const Settings = () => {
  const { t, lang, setLang } = useI18n();
  const current = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];

  return (
    <div className="space-y-6" data-testid="settings-page">
      <div>
        <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">System</div>
        <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">{t("settings.title")}</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-2xl">{t("settings.subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Language selector */}
        <section className="rounded-lg border border-border bg-card p-5 space-y-4" data-testid="settings-language-card">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-md bg-primary/15 border border-primary/40 flex items-center justify-center">
              <Translate size={18} weight="duotone" className="text-primary" />
            </div>
            <div>
              <div className="text-base font-semibold">{t("settings.language")}</div>
              <div className="text-xs text-muted-foreground">{t("settings.language.help")}</div>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Choose language</Label>
            <Select value={lang} onValueChange={setLang}>
              <SelectTrigger className="h-11 border-border bg-secondary/60" data-testid="settings-language-select">
                <SelectValue>
                  <span className="inline-flex items-center gap-2">
                    <GlobeHemisphereWest size={14} className="text-primary" />
                    {current.native_name} <span className="text-muted-foreground text-xs">({current.name})</span>
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {LANGUAGES.map((l) => (
                  <SelectItem key={l.code} value={l.code} data-testid={`settings-language-option-${l.code}`}>
                    <span className="inline-flex items-center gap-2">
                      <span>{l.native_name}</span>
                      <span className="text-muted-foreground text-xs">({l.name})</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="text-[11px] text-muted-foreground">
              Note: Sidebar, page titles, and key labels switch instantly. Detailed content will follow the same key as more translations are added.
            </div>
          </div>
        </section>

        {/* Earnings Calculator */}
        <EarningsCalculator />
      </div>
    </div>
  );
};

const EarningsCalculator = () => {
  const { t } = useI18n();
  const [total, setTotal]         = useState("");
  const [gstPct, setGstPct]       = useState("");
  const [commPct, setCommPct]     = useState("");
  const [extra, setExtra]         = useState("");

  const nums = useMemo(() => {
    const parse = (v) => {
      if (v === "" || v === null || v === undefined) return 0;
      const n = Number(v);
      return Number.isFinite(n) ? n : 0;
    };
    const T = parse(total);
    const G = parse(gstPct);
    const C = parse(commPct);
    const E = parse(extra);
    const gstAmt   = T * (G / 100);
    const commAmt  = T * (C / 100);
    const net      = Math.max(0, T - gstAmt - commAmt - E);
    return { T, gstAmt, commAmt, E, net };
  }, [total, gstPct, commPct, extra]);

  return (
    <section className="rounded-lg border border-border bg-card p-5 space-y-4" data-testid="settings-calculator-card">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-md bg-primary/15 border border-primary/40 flex items-center justify-center">
          <Calculator size={18} weight="duotone" className="text-primary" />
        </div>
        <div>
          <div className="text-base font-semibold">{t("settings.calculator")}</div>
          <div className="text-xs text-muted-foreground">{t("settings.calculator.help")}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Total Amount Received" icon={<CurrencyInrIcon size={13} />}>
          <Input inputMode="decimal" type="number" min="0" step="0.01" value={total} onChange={(e) => setTotal(e.target.value)} placeholder="0.00" data-testid="calc-total" />
        </Field>
        <Field label="GST (%) — optional" icon={<Percent size={13} />}>
          <Input inputMode="decimal" type="number" min="0" max="100" step="0.01" value={gstPct} onChange={(e) => setGstPct(e.target.value)} placeholder="e.g. 18" data-testid="calc-gst" />
        </Field>
        <Field label="Commission (%) — optional" icon={<Percent size={13} />}>
          <Input inputMode="decimal" type="number" min="0" max="100" step="0.01" value={commPct} onChange={(e) => setCommPct(e.target.value)} placeholder="e.g. 30" data-testid="calc-commission" />
        </Field>
        <Field label="Extra Charges — optional" icon={<CurrencyInrIcon size={13} />}>
          <Input inputMode="decimal" type="number" min="0" step="0.01" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="0.00" data-testid="calc-extra" />
        </Field>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-1">
        <Breakdown label="GST Amount"          value={nums.gstAmt}  testid="calc-gst-amt" />
        <Breakdown label="Commission Amount"   value={nums.commAmt} testid="calc-comm-amt" />
        <Breakdown label="Extra Charges"       value={nums.E}       testid="calc-extra-amt" />
      </div>

      <div className="rounded-md border border-primary/40 bg-primary/10 px-4 py-3" data-testid="calc-net">
        <div className="text-[10px] uppercase tracking-[0.22em] text-primary/80">Total Earnings</div>
        <div className="text-2xl font-semibold tabular-nums">₹ {inr.format(nums.net)}</div>
        <div className="text-[11px] text-muted-foreground mt-1">
          = ₹{inr.format(nums.T)} − ₹{inr.format(nums.gstAmt)} − ₹{inr.format(nums.commAmt)} − ₹{inr.format(nums.E)}
        </div>
      </div>
    </section>
  );
};

const Field = ({ label, icon, children }) => (
  <div className="space-y-1.5">
    <Label className="text-xs text-muted-foreground inline-flex items-center gap-1">{icon} {label}</Label>
    {children}
  </div>
);

const Breakdown = ({ label, value, testid }) => (
  <div className="border border-border rounded-md p-2.5 bg-secondary/40" data-testid={testid}>
    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
    <div className="text-sm font-medium tabular-nums">₹ {inr.format(value || 0)}</div>
  </div>
);

export default Settings;
