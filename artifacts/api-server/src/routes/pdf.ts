import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { personsTable, transactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import PDFDocument from "pdfkit";

const router: IRouter = Router();

const FONT_REG  = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
const FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";

// Page geometry
const PW    = 595;   // A4 width in pt
const PH    = 841;   // A4 height in pt
const ML    = 40;    // left margin
const MR    = 40;    // right margin
const CW    = PW - ML - MR;  // 515 usable width

// Brand colours
const DARK  = "#1b3a2f";
const GREEN = "#1a7a4a";
const RED   = "#c0392b";
const GRAY  = "#555555";
const LGRAY = "#999999";
const LINE  = "#e0e0e0";
const ALTBG = "#f7faf8";

// Column x-positions (all checked: last col ends at ML+CW = 555)
const COL = {
  date:    ML,           // width 88
  type:    ML + 93,      // width 58
  amount:  ML + 156,     // width 80
  method:  ML + 241,     // width 62
  note:    ML + 308,     // width 100
  balance: ML + 413,     // width 102 → 40+413+102 = 555 ✓
};

const COL_W = {
  date:    88,
  type:    58,
  amount:  80,
  method:  62,
  note:    100,
  balance: 102,
};

function fmtDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "numeric", month: "short", year: "numeric",
    });
  } catch { return dateStr; }
}

function fmtAmount(n: number): string {
  return `\u20B9${Math.abs(Math.round(n)).toLocaleString("en-IN")}`;
}

function fmtMethod(m: string): string {
  return ({ cash: "Cash", upi: "UPI", bank: "Bank Transfer", other: "Other" } as Record<string,string>)[m.toLowerCase()] ?? m;
}

function isOverdue(dueDate: string | null, status: string): boolean {
  if (!dueDate || status !== "pending") return false;
  const today = new Date(); today.setHours(0,0,0,0);
  const due   = new Date(dueDate); due.setHours(0,0,0,0);
  return due < today;
}

// Draws text safely at (x, y) with options, then restores doc.y to nextY
function cell(
  doc: PDFKit.PDFDocument,
  text: string,
  x: number,
  y: number,
  w: number,
  opts: PDFKit.Mixins.TextOptions & { nextY?: number } = {}
) {
  const { nextY, ...rest } = opts;
  doc.text(text, x, y, { width: w, lineBreak: false, ellipsis: true, ...rest });
  if (nextY !== undefined) doc.y = nextY;
}

router.get("/persons/:id/pdf", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  try {
    const [person] = await db.select().from(personsTable).where(eq(personsTable.id, id));
    if (!person) { res.status(404).json({ error: "Person not found" }); return; }

    const txns = await db.select().from(transactionsTable).where(eq(transactionsTable.personId, id));
    const sorted = [...txns].sort(
      (a, b) => new Date(a.transactionDate).getTime() - new Date(b.transactionDate).getTime()
    );

    let totalGiven = 0, totalReceived = 0, running = 0;
    const rows = sorted.map(t => {
      const amt = Number(t.amount);
      if (t.type === "given") { totalGiven += amt; running += amt; }
      else                    { totalReceived += amt; running -= amt; }
      return { ...t, amount: amt, runningBalance: running };
    });

    const balance  = totalGiven - totalReceived;
    const todayStr = fmtDate(new Date().toISOString().split("T")[0]);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition",
      `attachment; filename="udhaarbook-${person.name.replace(/\s+/g, "_")}.pdf"`);

    // margin:0 so pdfkit never auto-inserts pages — we manage breaks manually
    const doc = new PDFDocument({ margin: 0, size: "A4" });
    doc.registerFont("Reg",  FONT_REG);
    doc.registerFont("Bold", FONT_BOLD);
    doc.pipe(res);

    // ─────────────────────────────────────────────────────────────
    // HEADER
    // ─────────────────────────────────────────────────────────────
    const HDR_H = 56;
    doc.rect(ML, 30, CW, HDR_H).fill(DARK);

    doc.fillColor("#ffffff").font("Bold").fontSize(17)
      .text("UdhaarBook Statement", ML, 42, { width: CW, align: "center" });
    doc.fillColor("#9fd3bb").font("Reg").fontSize(9)
      .text("Personal Money Ledger", ML, 63, { width: CW, align: "center" });

    doc.y = 30 + HDR_H + 14;

    // ─────────────────────────────────────────────────────────────
    // PERSON INFO
    // ─────────────────────────────────────────────────────────────
    doc.font("Bold").fontSize(14).fillColor(DARK).text(person.name, ML, doc.y);
    doc.font("Reg").fontSize(9).fillColor(GRAY);
    if (person.mobile) doc.text(`Mobile: ${person.mobile}`);
    doc.text(`Statement Date: ${todayStr}`);
    doc.moveDown(0.5);

    // thin divider
    doc.moveTo(ML, doc.y).lineTo(ML + CW, doc.y).strokeColor(LINE).lineWidth(0.8).stroke();
    doc.moveDown(0.5);

    // ─────────────────────────────────────────────────────────────
    // SUMMARY BOX  (3 equal columns)
    // ─────────────────────────────────────────────────────────────
    const SBY = doc.y;
    const SBH = 58;
    const SC  = CW / 3;

    doc.rect(ML, SBY, CW, SBH).fill("#f2f8f5");
    // column separators
    for (let i = 1; i < 3; i++) {
      doc.moveTo(ML + SC * i, SBY + 8).lineTo(ML + SC * i, SBY + SBH - 8)
        .strokeColor("#cde8d8").lineWidth(0.8).stroke();
    }

    const sumItems = [
      { label: "TOTAL GIVEN",    value: fmtAmount(totalGiven),    color: RED   },
      { label: "TOTAL RECEIVED", value: fmtAmount(totalReceived), color: GREEN },
      {
        label: balance >= 0 ? "BALANCE (TO GET)" : "BALANCE (TO PAY)",
        value: fmtAmount(Math.abs(balance)),
        color: balance >= 0 ? GREEN : RED,
      },
    ];

    sumItems.forEach((item, i) => {
      const x = ML + SC * i + 10;
      doc.fillColor(LGRAY).font("Reg").fontSize(7)
        .text(item.label, x, SBY + 10, { width: SC - 20 });
      doc.fillColor(item.color).font("Bold").fontSize(13)
        .text(item.value, x, SBY + 22, { width: SC - 20 });
    });

    doc.y = SBY + SBH + 12;

    // ─────────────────────────────────────────────────────────────
    // TRANSACTIONS
    // ─────────────────────────────────────────────────────────────
    doc.font("Bold").fontSize(11).fillColor(DARK).text("Transactions", ML, doc.y);
    doc.moveDown(0.3);

    if (rows.length === 0) {
      doc.font("Reg").fontSize(10).fillColor(LGRAY).text("No transactions recorded.");
    } else {

      const drawTableHeader = () => {
        const hY = doc.y;
        doc.rect(ML, hY, CW, 18).fill(DARK);
        doc.fillColor("#ffffff").font("Bold").fontSize(7.5);
        cell(doc, "Date",         COL.date,    hY + 5, COL_W.date);
        cell(doc, "Type",         COL.type,    hY + 5, COL_W.type);
        cell(doc, "Amount",       COL.amount,  hY + 5, COL_W.amount);
        cell(doc, "Method",       COL.method,  hY + 5, COL_W.method);
        cell(doc, "Note",         COL.note,    hY + 5, COL_W.note);
        cell(doc, "Balance After",COL.balance, hY + 5, COL_W.balance, { align: "right" });
        doc.y = hY + 22;
      };

      drawTableHeader();

      let idx = 0;
      for (const t of rows) {
        const hasDue   = !!t.dueDate;
        const overdue  = isOverdue(t.dueDate ?? null, t.status);
        const rowH     = hasDue ? 30 : 20;

        // Page break — stop 50pt from bottom edge
        if (doc.y + rowH > PH - 50) {
          doc.addPage();
          doc.y = ML;
          drawTableHeader();
          idx = 0; // reset striping after page break for visual clarity
        }

        const rY     = doc.y;
        const bg     = idx % 2 === 0 ? "#ffffff" : ALTBG;
        const typeClr = t.type === "given" ? RED : GREEN;

        // Row background
        doc.rect(ML, rY, CW, rowH).fill(bg);

        // Date
        doc.fillColor(GRAY).font("Reg").fontSize(8.5)
          .text(fmtDate(t.transactionDate), COL.date, rY + 5, { width: COL_W.date, lineBreak: false });

        // Due date sub-line
        if (hasDue) {
          const dueLbl = overdue ? `Overdue since ${fmtDate(t.dueDate)}` : `Due: ${fmtDate(t.dueDate)}`;
          const dueClr = overdue ? RED : "#b07a00";
          doc.fillColor(dueClr).font("Bold").fontSize(7)
            .text(dueLbl, COL.date, rY + 17, { width: COL_W.date, lineBreak: false });
        }

        // Type
        const midY = hasDue ? rY + 12 : rY + 5;
        doc.fillColor(typeClr).font("Bold").fontSize(8.5)
          .text(t.type === "given" ? "Given" : "Received", COL.type, midY, { width: COL_W.type, lineBreak: false });

        // Amount
        doc.fillColor(typeClr).font("Bold").fontSize(9)
          .text(fmtAmount(t.amount), COL.amount, midY, { width: COL_W.amount, lineBreak: false });

        // Method
        doc.fillColor(GRAY).font("Reg").fontSize(8.5)
          .text(fmtMethod(t.paymentMethod), COL.method, rY + 5, { width: COL_W.method, lineBreak: false });

        // Note
        const note = (t.note && t.note !== "Settlement") ? t.note : (t.note === "Settlement" ? "Settlement" : "—");
        doc.fillColor(LGRAY).font("Reg").fontSize(8)
          .text(note, COL.note, rY + 5, { width: COL_W.note, lineBreak: false, ellipsis: true });

        // Balance After
        const balClr = t.runningBalance > 0 ? GREEN : t.runningBalance < 0 ? RED : GRAY;
        doc.fillColor(balClr).font("Bold").fontSize(9)
          .text(fmtAmount(Math.abs(t.runningBalance)), COL.balance, midY,
            { width: COL_W.balance, align: "right", lineBreak: false });

        // Row divider
        doc.moveTo(ML, rY + rowH).lineTo(ML + CW, rY + rowH)
          .strokeColor(LINE).lineWidth(0.4).stroke();

        doc.y = rY + rowH + 1;
        idx++;
      }
    }

    doc.end();
  } catch (err) {
    req.log.error({ err }, "Failed to generate PDF");
    if (!res.headersSent) res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
