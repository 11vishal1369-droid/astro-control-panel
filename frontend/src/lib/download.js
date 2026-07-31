import { toast } from "sonner";

// Cross-origin-safe file download.
// Browsers ignore <a download> for cross-origin URLs, so we fetch the resource
// into a same-origin Blob and click an object URL instead.
export const downloadDocument = async (url, filename = "document.jpg") => {
  if (!url) return;
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error("fetch failed");
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
    toast.success("Download started");
    return true;
  } catch {
    // Last-resort fallback: open in a new tab so the admin never gets
    // stranded on an image URL in the current window.
    window.open(url, "_blank", "noopener,noreferrer");
    toast.info("Opened document in a new tab — right-click to save");
    return false;
  }
};
