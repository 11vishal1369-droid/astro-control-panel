import { jsPDF } from "jspdf";
import { toast } from "sonner";
import { format } from "date-fns";

const line = (doc, y, x1 = 15, x2 = 195) => {
  doc.setDrawColor(200); doc.line(x1, y, x2, y);
};

const personRows = (doc, p, startY) => {
  let y = startY;
  const rows = [
    ["Name",         p?.name || ""],
    ["Date of Birth",p?.dob || ""],
    ["Birth Time",   p?.birth_time || ""],
    ["Birth City",   p?.birth_city || ""],
  ];
  doc.setFontSize(11);
  rows.forEach(([k, v]) => {
    doc.setTextColor(120); doc.text(k, 20, y);
    doc.setTextColor(20);  doc.text(String(v), 70, y);
    y += 7;
  });
  return y;
};

export const generateKundliPdf = (kundli) => {
  try {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    // Header
    doc.setFillColor(255, 107, 0);
    doc.rect(0, 0, 210, 24, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20); doc.setFont("helvetica", "bold");
    doc.text("AstroTalk", 15, 15);
    doc.setFontSize(11); doc.setFont("helvetica", "normal");
    doc.text(kundli.type === "matching" ? "Kundli Matching Report" : "Kundli Report", 15, 21);

    doc.setTextColor(20);
    doc.setFontSize(10);
    doc.text(`Generated: ${format(new Date(kundli.created_at), "d MMM yyyy, HH:mm")}`, 130, 21);

    // User
    let y = 35;
    doc.setFontSize(9); doc.setTextColor(120);
    doc.text(`Requested by: ${kundli.user_name} (${kundli.user_phone})`, 15, y);
    y += 5;
    line(doc, y); y += 7;

    if (kundli.type === "matching") {
      doc.setFontSize(13); doc.setFont("helvetica", "bold"); doc.setTextColor(20);
      doc.text("Groom (Male)", 15, y); y += 6;
      y = personRows(doc, kundli.male, y) + 3;
      line(doc, y); y += 7;

      doc.setFontSize(13); doc.setFont("helvetica", "bold");
      doc.text("Bride (Female)", 15, y); y += 6;
      doc.setFont("helvetica", "normal");
      y = personRows(doc, kundli.female, y) + 3;
      line(doc, y); y += 10;

      doc.setFontSize(11); doc.setTextColor(80);
      doc.text("Guna Milan (sample): 28 / 36 — highly compatible.", 15, y);
    } else {
      doc.setFontSize(13); doc.setFont("helvetica", "bold"); doc.setTextColor(20);
      doc.text("Birth Chart Details", 15, y); y += 6;
      doc.setFont("helvetica", "normal");
      y = personRows(doc, kundli.person, y) + 3;
      line(doc, y); y += 10;

      doc.setFontSize(11); doc.setTextColor(80);
      doc.text("Sample Reading:", 15, y); y += 6;
      const lines = [
        "Ascendant: Simha (Leo) — Strong leadership qualities.",
        "Moon Sign: Vrishabha (Taurus) — Grounded and patient.",
        "Sun Sign: Mesha (Aries) — Enterprising and bold.",
        "Mahadasha: Guru — Favorable period for growth (next 3 years).",
      ];
      lines.forEach((l) => { doc.setTextColor(40); doc.text(l, 20, y); y += 6; });
    }

    // Footer
    doc.setDrawColor(200);
    doc.line(15, 280, 195, 280);
    doc.setFontSize(8); doc.setTextColor(140);
    doc.text("Confidential — For personal use only. © AstroTalk", 15, 286);
    doc.text(`Kundli ID: ${kundli.id}`, 130, 286);

    const filename = kundli.type === "matching"
      ? `kundli-matching-${(kundli.male?.name || "match").replace(/\s+/g, "-").toLowerCase()}.pdf`
      : `kundli-${(kundli.person?.name || "chart").replace(/\s+/g, "-").toLowerCase()}.pdf`;
    doc.save(filename);
    toast.success("Kundli PDF downloaded");
  } catch (e) {
    toast.error("Failed to generate PDF");
  }
};
