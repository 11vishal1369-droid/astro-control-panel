import { Button } from "@/components/ui/button";
import { DownloadSimple } from "@phosphor-icons/react";
import { useState } from "react";
import { exportRows } from "@/lib/exportRows";
import { toast } from "sonner";

// Twin CSV/XLSX export buttons. `getRows` runs only on click so the caller
// can serialise the currently-filtered list. Supports async loaders so
// paginated views can fetch ALL matching rows (not just the current page).
const ExportButtons = ({ getRows, filenameBase, sheetName = "Data", testIdPrefix = "export" }) => {
  const [busy, setBusy] = useState(false);
  const run = async (ext) => {
    if (busy) return;
    setBusy(true);
    try {
      const rows = await getRows();
      exportRows(rows || [], filenameBase, ext, sheetName);
    } catch (e) {
      toast.error("Export failed");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={() => run("xlsx")} disabled={busy} data-testid={`${testIdPrefix}-xlsx`} className="border-border bg-secondary/60">
        <DownloadSimple size={14} className="mr-1.5" /> XLSX
      </Button>
      <Button variant="outline" size="sm" onClick={() => run("csv")} disabled={busy} data-testid={`${testIdPrefix}-csv`} className="border-border bg-secondary/60">
        <DownloadSimple size={14} className="mr-1.5" /> CSV
      </Button>
    </div>
  );
};

export default ExportButtons;
