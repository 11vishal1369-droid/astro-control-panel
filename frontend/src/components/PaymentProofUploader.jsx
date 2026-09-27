import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { UploadSimple, X, Eye, FileText } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

/**
 * Uploads a file (image or PDF) to /api/uploads (Firebase Storage on the backend).
 * Exposes { url, filename } via onChange when successful; onChange(null) when cleared.
 */
const PaymentProofUploader = ({ value, onChange, testId = "proof-uploader", disabled }) => {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { toast.error("File too large (max 10 MB)"); return; }
    const form = new FormData();
    form.append("file", file);
    setUploading(true);
    try {
      const r = await axios.post(`${API}/uploads`, form, { headers: { "Content-Type": "multipart/form-data" } });
      onChange({ url: r.data.url, filename: r.data.filename || file.name });
      toast.success("Payment proof uploaded");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div data-testid={testId}>
      {value?.url ? (
        <div className="flex items-center gap-3 rounded-md border border-border bg-secondary/40 p-3">
          {/\.(png|jpe?g|webp|gif)$/i.test(value.url) ? (
            <img src={value.url} alt={value.filename} className="h-14 w-14 rounded object-cover border border-border" />
          ) : (
            <div className="h-14 w-14 rounded border border-border bg-secondary flex items-center justify-center"><FileText size={22} className="text-primary" /></div>
          )}
          <div className="flex-1 min-w-0">
            <div className="text-sm truncate">{value.filename || "Uploaded proof"}</div>
            <div className="text-[10px] text-muted-foreground truncate">{value.url}</div>
          </div>
          <a href={value.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-border hover:border-primary hover:text-primary" data-testid={`${testId}-view`}>
            <Eye size={12} /> View
          </a>
          {!disabled ? (
            <button onClick={() => onChange(null)} data-testid={`${testId}-clear`} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-border hover:border-rose-500/50 hover:text-rose-400">
              <X size={12} /> Remove
            </button>
          ) : null}
        </div>
      ) : (
        <label className={"inline-flex items-center gap-2 text-xs h-9 px-3 rounded-md border border-dashed border-border bg-secondary/40 cursor-pointer hover:border-primary hover:text-primary " + (disabled || uploading ? "opacity-60 pointer-events-none" : "")} data-testid={`${testId}-btn`}>
          <UploadSimple size={14} /> {uploading ? "Uploading…" : "Upload proof (image/PDF, max 10 MB)"}
          <input type="file" accept="image/*,application/pdf" className="hidden" onChange={handleFile} disabled={disabled || uploading} data-testid={`${testId}-input`} />
        </label>
      )}
    </div>
  );
};

export default PaymentProofUploader;
