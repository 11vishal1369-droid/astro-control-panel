import { ArrowUpRight, ArrowDownRight } from "@phosphor-icons/react";

const KPICard = ({
  label,
  value,
  delta,
  icon: Icon,
  accent = false,
  currency = false,
  testId,
}) => {
  const positive = typeof delta === "number" ? delta >= 0 : true;
  const showDelta = typeof delta === "number";
  const positiveIsGood = label !== "Total Complaints";
  const good = positiveIsGood ? positive : !positive;

  return (
    <div
      data-testid={testId}
      className={[
        "group relative rounded-lg border bg-card p-6",
        "transition-transform transition-colors duration-200 ease-out",
        "hover:-translate-y-1 hover:border-primary/60",
        accent ? "border-primary/40 tracing-beam" : "border-border",
      ].join(" ")}
    >
      <div className="flex items-start justify-between">
        <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{label}</div>
        <div
          className={[
            "h-9 w-9 rounded-md flex items-center justify-center border",
            accent ? "bg-primary/15 border-primary/40 text-primary"
                   : "bg-secondary/70 border-border text-foreground",
          ].join(" ")}
        >
          {Icon ? <Icon size={18} weight="duotone" /> : null}
        </div>
      </div>

      <div className="mt-5 flex items-baseline gap-2">
        {currency ? <span className="text-primary text-2xl font-semibold">₹</span> : null}
        <div className="text-3xl sm:text-4xl tracking-tighter font-semibold">
          {value}
        </div>
      </div>

      {showDelta ? (
        <div className="mt-4 flex items-center gap-2 text-xs">
          <div
            className={[
              "inline-flex items-center gap-1 px-1.5 py-0.5 rounded border",
              good
                ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                : "text-rose-400 border-rose-500/30 bg-rose-500/10",
            ].join(" ")}
          >
            {positive ? <ArrowUpRight size={12} weight="bold" /> : <ArrowDownRight size={12} weight="bold" />}
            {Math.abs(delta)}%
          </div>
          <span className="text-muted-foreground">vs previous period</span>
        </div>
      ) : (
        <div className="mt-4 text-xs text-muted-foreground">All time value</div>
      )}
    </div>
  );
};

export default KPICard;
