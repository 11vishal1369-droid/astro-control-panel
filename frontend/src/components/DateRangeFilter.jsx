import { useState } from "react";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { CalendarBlank, CaretDown, Infinity as InfinityIcon } from "@phosphor-icons/react";

const PRESETS = [
  { key: "all_time", label: "All Time" },
  { key: "today",    label: "Today" },
  { key: "7d",       label: "Last 7 days" },
  { key: "30d",      label: "Last 30 days" },
  { key: "90d",      label: "Last 90 days" },
];

const DateRangeFilter = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState(undefined);

  const label = (() => {
    if (value.preset) {
      return PRESETS.find((p) => p.key === value.preset)?.label ?? "All Time";
    }
    if (value.start_date && value.end_date) {
      return `${format(new Date(value.start_date), "d MMM")} – ${format(new Date(value.end_date), "d MMM yyyy")}`;
    }
    return "All Time";
  })();

  const applyPreset = (key) => {
    onChange({ preset: key, start_date: null, end_date: null });
    setRange(undefined);
    setOpen(false);
  };

  const applyRange = () => {
    if (range?.from && range?.to) {
      onChange({
        preset: null,
        start_date: format(range.from, "yyyy-MM-dd"),
        end_date: format(range.to, "yyyy-MM-dd"),
      });
      setOpen(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          data-testid="date-range-filter-trigger"
          variant="outline"
          className="h-10 gap-2 border-border bg-secondary/60 hover:bg-secondary text-foreground"
        >
          {value.preset === "all_time" || (!value.preset && !value.start_date) ? (
            <InfinityIcon size={16} weight="bold" className="text-primary" />
          ) : (
            <CalendarBlank size={16} className="text-primary" />
          )}
          <span className="text-sm">{label}</span>
          <CaretDown size={14} className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-auto p-0 border-border bg-popover"
        data-testid="date-range-popover"
      >
        <div className="flex">
          <div className="w-40 p-3 border-r border-border space-y-1">
            <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground px-2 pb-2">
              Presets
            </div>
            {PRESETS.map((p) => {
              const active = value.preset === p.key;
              return (
                <button
                  key={p.key}
                  data-testid={`preset-${p.key}`}
                  onClick={() => applyPreset(p.key)}
                  className={[
                    "w-full text-left text-sm px-3 py-2 rounded-md transition-colors",
                    active
                      ? "bg-primary/15 text-primary border border-primary/40"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground border border-transparent",
                  ].join(" ")}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <div className="p-3">
            <Calendar
              mode="range"
              numberOfMonths={2}
              selected={range}
              onSelect={setRange}
              data-testid="date-range-calendar"
            />
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border mt-2">
              <Button
                variant="ghost"
                size="sm"
                data-testid="date-range-clear"
                onClick={() => { setRange(undefined); applyPreset("all_time"); }}
              >
                Clear
              </Button>
              <Button
                size="sm"
                data-testid="date-range-apply"
                onClick={applyRange}
                disabled={!range?.from || !range?.to}
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                Apply
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default DateRangeFilter;
