import { Wrench } from "@phosphor-icons/react";

const Placeholder = ({ section }) => {
  return (
    <div data-testid={`placeholder-${section.slug}`} className="space-y-6">
      <div>
        <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Section</div>
        <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">{section.label}</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl">
          This module is queued for build. The Dashboard is live — this section will unlock in the next iteration.
        </p>
      </div>

      <div className="relative rounded-lg border border-border bg-card overflow-hidden">
        <div className="absolute inset-0 cosmic-grid opacity-30 pointer-events-none" />
        <div className="relative p-10 lg:p-16 flex flex-col items-start gap-5">
          <div className="h-12 w-12 rounded-md bg-primary/10 border border-primary/40 flex items-center justify-center">
            <Wrench size={22} weight="duotone" className="text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-medium">Coming soon</h2>
            <p className="text-sm text-muted-foreground mt-1 max-w-lg">
              We prioritised a live, working Dashboard first. Tell me which section to build next and I’ll wire it end-to-end.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Placeholder;
