import { useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Eye, DownloadSimple, Spinner } from "@phosphor-icons/react";
import { downloadDocument } from "@/lib/download";

const DocumentPreviewDialog = ({ preview, onClose }) => {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (!preview?.url || downloading) return;
    setDownloading(true);
    await downloadDocument(preview.url, preview.filename || "document.jpg");
    setDownloading(false);
  };

  return (
    <Dialog open={!!preview} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        data-testid="doc-fullscreen"
        className="bg-card border-border p-0 overflow-hidden max-w-none w-screen h-screen sm:w-[96vw] sm:h-[92vh] rounded-none sm:rounded-lg flex flex-col"
      >
        <div className="p-4 border-b border-border flex items-start justify-between gap-4">
          <div className="min-w-0">
            <DialogTitle className="flex items-center gap-2 text-base">
              <Eye size={16} className="text-primary" weight="duotone" /> {preview?.title}
            </DialogTitle>
            <DialogDescription className="text-xs mt-0.5">
              Full-screen document preview.
            </DialogDescription>
          </div>
          <button
            onClick={handleDownload}
            disabled={downloading}
            data-testid="doc-fullscreen-download"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-primary text-primary-foreground text-xs uppercase tracking-widest hover:bg-primary/90 transition-colors disabled:opacity-60"
          >
            {downloading
              ? <Spinner size={13} className="animate-spin" />
              : <DownloadSimple size={13} weight="bold" />}
            Download
          </button>
        </div>
        <div className="flex-1 min-h-0 bg-[#050506] flex items-center justify-center overflow-auto">
          {preview?.url ? (
            <img
              src={preview.url}
              alt="document"
              className="max-w-full max-h-full object-contain"
              data-testid="doc-fullscreen-img"
            />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default DocumentPreviewDialog;
