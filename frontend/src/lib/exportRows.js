import * as XLSX from "xlsx";
import { toast } from "sonner";

// Downloads an array of plain-object rows as either .xlsx or .csv.
// Used across every list view in the admin panel so exports always
// respect currently applied filters/search.
export const exportRows = (rows, filenameBase, extension = "xlsx", sheetName = "Data") => {
  if (!rows || rows.length === 0) {
    toast.info("Nothing to export in the current view.");
    return;
  }
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `${filenameBase}-${stamp}.${extension}`);
  toast.success(`Exported ${rows.length} rows as ${extension.toUpperCase()}`);
};
