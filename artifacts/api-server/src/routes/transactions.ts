import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { transactionsTable, personsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateTransactionBody, UpdateTransactionBody } from "@workspace/api-zod";
import { recalculatePersonBalance } from "./persons";

const router: IRouter = Router();

// POST /transactions
router.post("/transactions", async (req, res) => {
  const parsed = CreateTransactionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.issues });
    return;
  }
  const { personId, amount, type, paymentMethod, transactionDate, dueDate, status, note } = parsed.data;
  if (amount <= 0) {
    res.status(400).json({ error: "Amount must be positive" });
    return;
  }
  try {
    const [person] = await db.select().from(personsTable).where(eq(personsTable.id, personId));
    if (!person) { res.status(400).json({ error: "Person not found" }); return; }

    const [txn] = await db
      .insert(transactionsTable)
      .values({
        personId,
        amount: String(amount),
        type,
        paymentMethod,
        transactionDate,
        dueDate: dueDate ?? null,
        status,
        note: note ?? null,
      })
      .returning();

    await recalculatePersonBalance(personId);

    const allTxns = await db.select().from(transactionsTable).where(eq(transactionsTable.personId, personId));
    const sorted = allTxns.sort(
      (a, b) => new Date(a.transactionDate).getTime() - new Date(b.transactionDate).getTime()
    );
    let running = 0;
    let dueStatus: "overdue" | "due_soon" | "none" = "none";
    for (const t of sorted) {
      const amt = Number(t.amount);
      if (t.type === "given") running += amt;
      else running -= amt;
      if (t.id === txn.id) {
        dueStatus = calculateDueStatus(t.dueDate, t.status);
        break;
      }
    }

    res.status(201).json({
      id: txn.id,
      personId: txn.personId,
      amount: Number(txn.amount),
      type: txn.type,
      paymentMethod: txn.paymentMethod,
      transactionDate: txn.transactionDate,
      dueDate: txn.dueDate ?? null,
      status: txn.status,
      note: txn.note ?? null,
      runningBalance: running,
      dueStatus,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to create transaction");
    res.status(500).json({ error: "Internal server error" });
  }
});

// PUT /transactions/:id
router.put("/transactions/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = UpdateTransactionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.issues });
    return;
  }
  try {
    const [existing] = await db.select().from(transactionsTable).where(eq(transactionsTable.id, id));
    if (!existing) { res.status(404).json({ error: "Transaction not found" }); return; }

    const updates: Record<string, unknown> = {};
    if (parsed.data.amount !== undefined) {
      if (parsed.data.amount <= 0) { res.status(400).json({ error: "Amount must be positive" }); return; }
      updates.amount = String(parsed.data.amount);
    }
    if (parsed.data.type !== undefined) updates.type = parsed.data.type;
    if (parsed.data.paymentMethod !== undefined) updates.paymentMethod = parsed.data.paymentMethod;
    if (parsed.data.transactionDate !== undefined) updates.transactionDate = parsed.data.transactionDate;
    if (parsed.data.dueDate !== undefined) updates.dueDate = parsed.data.dueDate ?? null;
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    if (parsed.data.note !== undefined) updates.note = parsed.data.note ?? null;

    const [updated] = await db
      .update(transactionsTable)
      .set(updates)
      .where(eq(transactionsTable.id, id))
      .returning();

    await recalculatePersonBalance(existing.personId);

    const allTxns = await db.select().from(transactionsTable).where(eq(transactionsTable.personId, existing.personId));
    const sorted = allTxns.sort(
      (a, b) => new Date(a.transactionDate).getTime() - new Date(b.transactionDate).getTime()
    );
    let running = 0;
    let dueStatus: "overdue" | "due_soon" | "none" = "none";
    for (const t of sorted) {
      const amt = Number(t.amount);
      if (t.type === "given") running += amt;
      else running -= amt;
      if (t.id === updated.id) {
        dueStatus = calculateDueStatus(t.dueDate, t.status);
        break;
      }
    }

    res.json({
      id: updated.id,
      personId: updated.personId,
      amount: Number(updated.amount),
      type: updated.type,
      paymentMethod: updated.paymentMethod,
      transactionDate: updated.transactionDate,
      dueDate: updated.dueDate ?? null,
      status: updated.status,
      note: updated.note ?? null,
      runningBalance: running,
      dueStatus,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to update transaction");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /transactions/:id
router.delete("/transactions/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  try {
    const [existing] = await db.select().from(transactionsTable).where(eq(transactionsTable.id, id));
    if (!existing) { res.status(404).json({ error: "Transaction not found" }); return; }
    await db.delete(transactionsTable).where(eq(transactionsTable.id, id));
    await recalculatePersonBalance(existing.personId);
    res.json({ success: true, message: "Transaction deleted successfully" });
  } catch (err) {
    req.log.error({ err }, "Failed to delete transaction");
    res.status(500).json({ error: "Internal server error" });
  }
});

function calculateDueStatus(dueDate: string | null | undefined, status: string): "overdue" | "due_soon" | "none" {
  if (!dueDate || status !== "pending") return "none";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return "overdue";
  if (diffDays <= 2) return "due_soon";
  return "none";
}

export default router;
