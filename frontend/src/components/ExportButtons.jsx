import { Button } from "@/components/ui/button";
import { DownloadSimple } from "@phosphor-icons/react";
import { exportRows } from "@/lib/exportRows";

// Twin CSV/XLSX export buttons. `getRows` runs only on click so the caller
// can serialise the currently-filtered list.
const ExportButtons = ({ getRows, filenameBase, sheetName = "Data", testIdPrefix = "export" }) => {
  const run = (ext) => exportRows(getRows() || [], filenameBase, ext, sheetName);
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={() => run("xlsx")} data-testid={`${testIdPrefix}-xlsx`} className="border-border bg-secondary/60">
        <DownloadSimple size={14} className="mr-1.5" /> XLSX
      </Button>
      <Button variant="outline" size="sm" onClick={() => run("csv")} data-testid={`${testIdPrefix}-csv`} className="border-border bg-secondary/60">
        <DownloadSimple size={14} className="mr-1.5" /> CSV
      </Button>
    </div>
  );
};

export default ExportButtons;
